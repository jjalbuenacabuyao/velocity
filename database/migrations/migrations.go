package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "2026_12_16_000000_create_workspaces_tables", Run: createWorkspacesTables},
	{Name: "2026_12_16_000001_create_teams_tables", Run: createTeamsTables},
	{Name: "2026_12_16_000002_create_issues_tables", Run: createIssuesTables},
	{Name: "2026_12_17_000000_create_projects_and_sprints_tables", Run: createProjectsAndSprintsTables},
	{Name: "2026_12_17_000001_create_pages_table", Run: createPagesTable},
	{Name: "2026_12_17_000002_create_attachments_table", Run: createAttachmentsTable},
	{Name: "2026_12_17_000003_create_notifications_table", Run: createNotificationsTable},
	{Name: "2026_12_17_000004_create_invitations_table", Run: createInvitationsTable},
	{Name: "2026_12_20_000000_create_features_table", Run: createFeaturesTable},
	{Name: "2026_12_21_000000_add_sprint_threads", Run: addSprintThreads},
	{Name: "2026_12_22_000000_order_issues_uniquely", Run: orderIssuesUniquely},
	{Name: "2026_12_22_000001_create_automations_tables", Run: createAutomationsTables},
	{Name: "2026_12_22_000002_add_sprint_to_automation_runs", Run: addSprintToAutomationRuns},
	{Name: "2026_12_29_000000_create_favorites_table", Run: createFavoritesTable},
	{Name: "2026_12_30_000000_create_scrum_tasks_tables", Run: createScrumTasksTables},
	{Name: "2026_12_31_000000_add_color_and_is_free_to_scrum_tasks", Run: addColorAndIsFreeToScrumTasks},
	{Name: "2026_12_31_000001_add_is_all_day_to_scrum_tasks", Run: addIsAllDayToScrumTasks},
	{Name: "2026_12_31_000002_create_scrum_series_tables", Run: createScrumSeriesTables},
	{Name: "2027_01_01_000000_create_issue_states_table", Run: createIssueStatesTable},
	{Name: "2027_01_01_000001_add_notification_emails", Run: addNotificationEmails},
	{Name: "2027_01_02_000000_create_project_milestones_and_updates_tables", Run: createProjectMilestonesAndUpdatesTables},
	{Name: "2027_01_02_000001_create_custom_fields_tables", Run: createCustomFieldsTables},
	{Name: "2027_01_02_000002_create_issue_templates_tables", Run: createIssueTemplatesTables},
	{Name: "2027_01_03_000000_create_page_versions_table", Run: createPageVersionsTable},
	{Name: "2027_01_04_000000_create_trashed_items_table", Run: createTrashedItemsTable},
}
