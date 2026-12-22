package issues

import (
	"context"
	"net/http"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/broadcast"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/events"
	"app/handlers/access"
	"app/models"
	"app/policies"
)

// StoreIssue is a new issue. It goes after the workspace's others.
type StoreIssue struct {
	Title           string      `json:"title"`
	Description     string      `json:"description"`
	StatusID        uuid.UUID   `json:"statusId"`
	TeamID          uuid.UUID   `json:"teamId"`
	ParentIssueID   *uuid.UUID  `json:"parentIssueId"`
	StartDate       *string     `json:"startDate"`
	DueDate         *string     `json:"dueDate"`
	AssigneeID      *uuid.UUID  `json:"assigneeId"`
	PriorityLevelID *uuid.UUID  `json:"priorityLevelId"`
	ProjectID       *uuid.UUID  `json:"projectId"`
	SprintID        *uuid.UUID  `json:"sprintId"`
	TagIDs          []uuid.UUID `json:"tagIds"`
}

func (f *StoreIssue) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Required),
		rule.Field(&f.StatusID, rule.Required),
		rule.Field(&f.TeamID, rule.Required),
		rule.Field(&f.TagIDs, rule.Max(100)),
	)
}

func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	visibility, err := workspace.VisibilityFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}

	query := visibility.Scope(db.Table("issues").WhereEq("issues.workspace_id", workspace.ID))
	if term := r.URL.Query().Get("search"); term != "" {
		query = models.SearchIssues(query, term)
	}

	found, err := query.OrderByDesc("issues.created_at").Limit(20).Get[models.Issue](r)
	if err != nil {
		return web.Fail(err)
	}

	described, err := models.DescribeIssues(r, found, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreIssue]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var issue models.Issue

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		// Which team the user may file the issue in comes before the rest.
		team, err := teamIn(ctx, &workspace, form.TeamID)
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.JoinTeamIssues(&workspace, &team)); err != nil {
			return err
		}

		issue = models.Issue{
			WorkspaceID: workspace.ID,
			TeamID:      team.ID,
			CreatedByID: &user.ID,
			Title:       form.Title,
			Description: models.SanitizeRichText(form.Description),
		}

		status, err := statusIn(ctx, &workspace, form.StatusID)
		if err != nil {
			return err
		}
		issue.StatusID = status.ID

		if form.PriorityLevelID != nil {
			priority, err := priorityIn(ctx, &workspace, *form.PriorityLevelID)
			if err != nil {
				return err
			}
			issue.PriorityLevelID = &priority.ID
		}
		if form.AssigneeID != nil {
			assignee, err := assigneeIn(ctx, &workspace, *form.AssigneeID)
			if err != nil {
				return err
			}
			issue.AssigneeID = &assignee.ID
		}
		if form.ProjectID != nil {
			project, err := projectIn(ctx, &team, *form.ProjectID)
			if err != nil {
				return err
			}
			issue.ProjectID = &project.ID
		}
		if form.SprintID != nil {
			sprint, err := sprintIn(ctx, &team, user, *form.SprintID)
			if err != nil {
				return err
			}
			issue.SprintID = &sprint.ID
		}

		if issue.StartDate, err = parseDate(form.StartDate); err != nil {
			return err
		}
		if issue.DueDate, err = parseDate(form.DueDate); err != nil {
			return err
		}

		if form.ParentIssueID != nil {
			parent, err := model.Related[models.Issue](&workspace, "issues").Find(ctx, *form.ParentIssueID)
			if db.IsNotFound(err) {
				return invalid("parent issue")
			}
			if err != nil {
				return err
			}
			if err := auth.Authorize(ctx, policies.ViewIssue(&workspace, &parent)); err != nil {
				return err
			}
			issue.ParentIssueID = &parent.ID
		}

		tags, err := tagsIn(ctx, &workspace, form.TagIDs)
		if err != nil {
			return err
		}

		if issue.IssueKey, err = workspace.NextIssueKey(ctx, team.TeamCode); err != nil {
			return err
		}
		if issue.Order, err = workspace.NextIssueOrder(ctx); err != nil {
			return err
		}
		if err := model.Create(ctx, &issue); err != nil {
			return err
		}
		if _, err := model.Sync(ctx, &issue, "tags", tagIDs(tags)); err != nil {
			return err
		}

		if err := issue.Record(ctx, user.ID, models.Change{Field: models.ActivityCreated, Message: "created this issue"}); err != nil {
			return err
		}
		if err := issue.MovedSprint(ctx, user, nil, issue.SprintID); err != nil {
			return err
		}
		if issue.AssigneeID != nil {
			if err := issue.Subscribe(ctx, *issue.AssigneeID); err != nil {
				return err
			}
			if err := issue.NotifyAssignee(ctx, user, *issue.AssigneeID); err != nil {
				return err
			}
		}

		if err := models.RecalculateProgress(ctx, issue.ParentIssueID); err != nil {
			return err
		}

		return event.Dispatch(broadcast.ToOthers(ctx), events.IssueCreated{WorkspaceID: workspace.ID, IssueID: issue.ID})
	})
	if err != nil {
		return web.Fail(err)
	}

	visibility, err := workspace.VisibilityOf(r, user)
	if err != nil {
		return web.Fail(err)
	}
	described, err := issue.Describe(r, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(described)
}

func Show(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	visibility, err := workspace.VisibilityOf(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}
	described, err := issue.Describe(r, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

func Destroy(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.EditIssue)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var files []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		issue, err := model.Related[models.Issue](&workspace, "issues").Find(ctx, issue.ID)
		if err != nil {
			return err
		}
		files, err = model.Query[models.Attachment]().WhereEq("issue_id", issue.ID).Get(ctx)
		if err != nil {
			return err
		}
		// They are top-level once it is gone, which the browsers are told.
		subIssueIDs, err := db.Table("issues").WhereEq("parent_issue_id", issue.ID).Pluck[uuid.UUID](ctx, "id")
		if err != nil {
			return err
		}
		// While the issue is still there, as telling who may read of it needs it.
		if err := issue.MovedSprint(ctx, user, issue.SprintID, nil); err != nil {
			return err
		}
		if err := model.Delete(ctx, &issue); err != nil {
			return err
		}
		if err := models.RecalculateProgress(ctx, issue.ParentIssueID); err != nil {
			return err
		}

		return event.Dispatch(broadcast.ToOthers(ctx), events.IssueDeleted{
			WorkspaceID:   workspace.ID,
			IssueID:       issue.ID,
			TeamID:        issue.TeamID,
			CreatedByID:   issue.CreatedByID,
			ParentIssueID: issue.ParentIssueID,
			SubIssueIDs:   subIssueIDs,
		})
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, files)

	return web.NoContent()
}
