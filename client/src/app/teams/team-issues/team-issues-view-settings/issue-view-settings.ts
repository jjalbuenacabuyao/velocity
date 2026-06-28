export type IssueGroupingOptionValue =
  | 'none'
  | 'status'
  | 'priority'
  | 'assignee';

export type IssueGroupingOption = {
  label: string;
  value: IssueGroupingOptionValue;
};

export type IssueViewMode = 'list' | 'board';

export type IssueViewSettings = {
  viewMode: IssueViewMode;
  grouping: IssueGroupingOptionValue;
  subGrouping: IssueGroupingOptionValue;
};

export const DEFAULT_ISSUE_VIEW_SETTINGS: IssueViewSettings = {
  viewMode: 'list',
  grouping: 'status',
  subGrouping: 'none',
};
