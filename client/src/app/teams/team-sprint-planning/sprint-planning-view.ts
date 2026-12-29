import {
  coerceIssueSortDirection,
  coerceIssueSortField,
  IssueGroupingOptionValue,
  IssueSortDirection,
  IssueSortField,
} from '../team-issues/team-issues-view-settings/issue-view-settings';

export type SprintPlanningGrouping = Exclude<
  IssueGroupingOptionValue,
  'sprint' | 'team'
>;

export type SprintPlanningView = {
  grouping: SprintPlanningGrouping;
  sortField: IssueSortField;
  sortDirection: IssueSortDirection;
};

export const DEFAULT_SPRINT_PLANNING_VIEW: SprintPlanningView = {
  grouping: 'status',
  sortField: 'manual',
  sortDirection: 'asc',
};

export const SPRINT_PLANNING_GROUPINGS: {
  value: SprintPlanningGrouping;
  label: string;
}[] = [
  { value: 'none', label: 'None' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'project', label: 'Project' },
  { value: 'tag', label: 'Tag' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'startDate', label: 'Start date' },
];

export const SPRINT_PLANNING_SORTS: {
  value: IssueSortField;
  label: string;
}[] = [
  { value: 'manual', label: 'Manual' },
  { value: 'priority', label: 'Priority' },
  { value: 'storyPoints', label: 'Story points' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'startDate', label: 'Start date' },
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Updated' },
  { value: 'title', label: 'Title' },
  { value: 'status', label: 'Status' },
  { value: 'assignee', label: 'Assignee' },
];

export function normalizeSprintPlanningView(
  value: unknown,
): SprintPlanningView {
  const stored = (value ?? {}) as Partial<SprintPlanningView>;
  const grouping = SPRINT_PLANNING_GROUPINGS.find(
    (option) => option.value === stored.grouping,
  );
  const sortField = coerceIssueSortField(
    stored.sortField ?? DEFAULT_SPRINT_PLANNING_VIEW.sortField,
  );

  return {
    grouping: grouping?.value ?? DEFAULT_SPRINT_PLANNING_VIEW.grouping,
    sortField,
    // Ranks only read one way.
    sortDirection:
      sortField === 'manual'
        ? 'asc'
        : coerceIssueSortDirection(stored.sortDirection),
  };
}
