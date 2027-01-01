export const ISSUE_FILTER_FIELDS = [
  'status',
  'priority',
  'assignee',
  'tag',
  'project',
  'milestone',
  'sprint',
  'startDate',
  'dueDate',
  'quarter',
  'customField',
] as const;

export type IssueFilterField = (typeof ISSUE_FILTER_FIELDS)[number];

export const MY_ISSUES_FILTER_FIELDS = ISSUE_FILTER_FIELDS.filter(
  (field) => field !== 'assignee',
);

export type IssueFilterOperator = 'is' | 'isNot';

export type IssueFilter = {
  field: IssueFilterField;
  operator: IssueFilterOperator;
  values: string[];
};

// What a list request can be narrowed by. A team group loads its rows by
// narrowing to the team, which isn't a filter anyone can pick.
export type IssueQueryFilter = Omit<IssueFilter, 'field'> & {
  field: IssueFilterField | 'team';
};

export type IssueQueryFilterField = IssueQueryFilter['field'];

export const NO_VALUE_FILTER_ID = 'none';

export const DATE_BUCKET_VALUE_PREFIX = 'date:';
export const RANGE_VALUE_PREFIX = 'range:';
export const QUARTER_VALUE_PREFIX = 'quarter:';
