package models

import (
	"context"
	"strings"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

type SoleAdminError struct {
	Workspaces []string
}

func (e *SoleAdminError) Error() string {
	return "You're the only admin of " + strings.Join(e.Workspaces, ", ") +
		". Make someone else an admin before deleting your account."
}

// DeleteAccount deletes the user along with what they made: the workspaces they
// created and still run, those nobody else is in, and their issues, projects,
// comments and files elsewhere, and the invitations they sent, which the
// database removes with them. It returns the attachments whose files should
// be removed once the transaction has committed. Call it inside one.
func DeleteAccount(ctx context.Context, user *User) ([]Attachment, error) {
	workspaces, err := lockWorkspacesOf(ctx, user.ID)
	if err != nil {
		return nil, err
	}

	// Decide every workspace's fate before touching any of them.
	var purged, kept []Workspace
	var stranded []string
	for _, workspace := range workspaces {
		members, err := model.Related[WorkspaceUser](&workspace, "members").Get(ctx)
		if err != nil {
			return nil, err
		}

		var role WorkspaceRole
		others, otherAdmins := 0, 0
		for _, member := range members {
			switch {
			case member.ID == user.ID:
				role = member.Join.Role
			case member.Join.Role == RoleAdmin:
				others, otherAdmins = others+1, otherAdmins+1
			default:
				others++
			}
		}
		created := workspace.CreatedByID != nil && *workspace.CreatedByID == user.ID

		switch {
		// Having created a workspace is no claim on it after being removed or
		// demoted.
		case role != "" && (others == 0 || role == RoleAdmin && created):
			purged = append(purged, workspace)
		case role == RoleAdmin && otherAdmins == 0:
			stranded = append(stranded, workspace.Name)
		default:
			kept = append(kept, workspace)
		}
	}
	if len(stranded) > 0 {
		return nil, &SoleAdminError{Workspaces: stranded}
	}

	var files []Attachment
	for _, workspace := range purged {
		gone, err := workspace.Purge(ctx)
		if err != nil {
			return nil, err
		}
		files = append(files, gone...)
	}

	gone, err := deleteWorkOf(ctx, user.ID)
	if err != nil {
		return nil, err
	}
	files = append(files, gone...)

	for _, workspace := range kept {
		if err := handOverPages(ctx, &workspace, user.ID); err != nil {
			return nil, err
		}
	}

	// The database removes their memberships, subscriptions, favorites, saved
	// views, scrum tasks and scrum series. It also takes their name off the page
	// versions they wrote, which stay in the history of those pages.
	return files, model.Delete(ctx, user)
}

// lockWorkspacesOf locks every workspace the user is in or has made something
// in, always in the same order.
func lockWorkspacesOf(ctx context.Context, userID uuid.UUID) ([]Workspace, error) {
	return model.Query[Workspace]().
		WhereRaw(`id in (
			select workspace_id from workspace_user where user_id = ?
			union select workspace_id from issues where created_by_id = ?
			union select workspace_id from projects where created_by_id = ?
			union select projects.workspace_id from project_updates
				join projects on projects.id = project_updates.project_id
				where project_updates.created_by_id = ?
			union select workspace_id from sprints where created_by_id = ?
			union select workspace_id from pages where created_by_id = ?
			union select workspace_id from automations where actor_id = ?
			union select workspace_id from trashed_items where created_by_id = ?
		)`, userID, userID, userID, userID, userID, userID, userID, userID).
		OrderBy("id").
		LockForUpdate().
		Get(ctx)
}

func deleteWorkOf(ctx context.Context, userID uuid.UUID) ([]Attachment, error) {
	files, err := model.Query[Attachment]().
		WhereRaw(`created_by_id = ?
			or issue_id in (select id from issues where created_by_id = ?)
			or sprint_id in (
				select sprints.id from sprints
				join sprint_statuses on sprint_statuses.id = sprints.sprint_status_id
				where sprints.created_by_id = ? and sprint_statuses.sprint_status_type = ?
			)
			or comment_id in (
				select comments.id from comments
				left join comments parents on parents.id = comments.parent_comment_id
				where comments.created_by_id = ? or parents.created_by_id = ?
			)`, userID, userID, userID, SprintDraft, userID, userID).
		Get(ctx)
	if err != nil {
		return nil, err
	}

	// What they made goes from the trash too, except for pages, which stay.
	trashed, err := TrashedFiles(ctx, "created_by_id = ? and type <> ?", userID, TrashedPage)
	if err != nil {
		return nil, err
	}
	files = append(files, trashed...)
	_, err = db.Table("trashed_items").WhereEq("created_by_id", userID).Where("type", "!=", TrashedPage).Delete(ctx)
	if err != nil {
		return nil, err
	}

	// The issues above theirs, whose progress is about to change.
	parents, err := db.Table("issues").
		WhereEq("created_by_id", userID).
		WhereNotNull("parent_issue_id").
		Pluck[uuid.UUID](ctx, "parent_issue_id")
	if err != nil {
		return nil, err
	}

	// A draft sprint is its creator's alone, so nobody would ever see it again.
	_, err = db.Table("sprints").
		WhereEq("created_by_id", userID).
		WhereIn("sprint_status_id", db.Table("sprint_statuses").
			WhereEq("sprint_status_type", SprintDraft).
			Select("id")).
		Delete(ctx)
	if err != nil {
		return nil, err
	}

	// The sprints that stay lose the issues that go, which their history says.
	leaving, err := model.Query[Issue]().WhereEq("created_by_id", userID).WhereNotNull("sprint_id").Get(ctx)
	if err != nil {
		return nil, err
	}
	for _, issue := range leaving {
		sprint := Sprint{ID: *issue.SprintID}
		change := Change{Field: ActivityIssues, Message: "removed " + issue.IssueKey, Issue: &issue}
		if err := sprint.Record(ctx, nil, change); err != nil {
			return nil, err
		}
	}

	// Notifications about what they did go with it. Those they received go with
	// the user, and those about their issues with the issues.
	if _, err := db.Table("notifications").WhereEq("actor_id", userID).Delete(ctx); err != nil {
		return nil, err
	}

	// A personal automation is theirs alone, so nobody else would ever see it.
	_, err = db.Table("automations").WhereEq("actor_id", userID).WhereEq("personal", true).Delete(ctx)
	if err != nil {
		return nil, err
	}

	// An automation acts as whoever saved it last, so with nobody to act as it
	// stops until someone saves it again.
	_, err = db.Table("automations").
		WhereEq("actor_id", userID).
		Update(ctx, db.Values{"actor_id": nil, "enabled": false, "next_run_at": nil})
	if err != nil {
		return nil, err
	}

	for _, table := range []string{"attachments", "activities", "comments", "issues", "project_updates", "projects"} {
		if _, err := db.Table(table).WhereEq("created_by_id", userID).Delete(ctx); err != nil {
			return nil, err
		}
	}

	for _, id := range parents {
		if err := RecalculateProgress(ctx, &id); err != nil {
			return nil, err
		}
	}

	return files, nil
}

// handOverPages gives the user's pages to an admin of the workspace: its creator
// if they are one, or else the longest-standing. A team's page stays reachable
// that way.
func handOverPages(ctx context.Context, workspace *Workspace, userID uuid.UUID) error {
	admins, err := model.Related[WorkspaceUser](workspace, "members").
		WhereEq("workspace_user.role", RoleAdmin).
		Where("users.id", "!=", userID).
		OrderBy("workspace_user.created_at").
		OrderBy("users.id").
		Get(ctx)
	if err != nil || len(admins) == 0 {
		return err
	}

	heir := admins[0].ID
	for _, admin := range admins {
		if workspace.CreatedByID != nil && admin.ID == *workspace.CreatedByID {
			heir = admin.ID
		}
	}

	_, err = db.Table("pages").
		WhereEq("workspace_id", workspace.ID).
		WhereEq("created_by_id", userID).
		Update(ctx, db.Values{"created_by_id": heir})

	return err
}
