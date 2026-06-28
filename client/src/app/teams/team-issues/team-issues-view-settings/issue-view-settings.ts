export type IssueGroupingOptionValue =
  | 'none'
  | 'status'
  | 'priority'
  | 'assignee';

export type IssueGroupingOption = {
  label: string;
  value: IssueGroupingOptionValue;
};

export type IssueViewMode = 'list' | 'kanban';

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

export function coerceIssueViewMode(value: unknown): IssueViewMode {
  if (value === 'kanban' || value === 'board') return 'kanban';

  return 'list';
}

export function coerceIssueGroupingOptionValue(
  value: unknown,
): IssueGroupingOptionValue {
  if (
    value === 'none' ||
    value === 'status' ||
    value === 'priority' ||
    value === 'assignee'
  ) {
    return value;
  }

  return 'none';
}

export function normalizeIssueViewSettings(
  value: unknown,
): IssueViewSettings {
  const settings =
    value && typeof value === 'object'
      ? (value as Partial<Record<keyof IssueViewSettings, unknown>>)
      : {};

  return {
    viewMode: coerceIssueViewMode(settings.viewMode),
    grouping: coerceIssueGroupingOptionValue(
      settings.grouping ?? DEFAULT_ISSUE_VIEW_SETTINGS.grouping,
    ),
    subGrouping: coerceIssueGroupingOptionValue(
      settings.subGrouping ?? DEFAULT_ISSUE_VIEW_SETTINGS.subGrouping,
    ),
  };
}
