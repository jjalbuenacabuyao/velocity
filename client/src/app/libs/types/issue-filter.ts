export const ISSUE_FILTER_FIELDS = [
  'status',
  'priority',
  'assignee',
  'tag',
  'project',
  'sprint',
] as const;

export type IssueFilterField = (typeof ISSUE_FILTER_FIELDS)[number];

export const SPRINT_PAGE_FILTER_FIELDS = ISSUE_FILTER_FIELDS.filter(
  (field) => field !== 'sprint',
);

export const MY_ISSUES_FILTER_FIELDS = ISSUE_FILTER_FIELDS.filter(
  (field) => field !== 'assignee',
);

export type IssueFilterOperator = 'is' | 'isNot';

export type IssueFilter = {
  field: IssueFilterField;
  operator: IssueFilterOperator;
  values: string[];
};

export const NO_VALUE_FILTER_ID = 'none';
