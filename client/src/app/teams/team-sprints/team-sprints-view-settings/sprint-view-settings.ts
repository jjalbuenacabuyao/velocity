import {
  coerceIssueGroupingOptionValue,
  DEFAULT_ISSUE_TABLE_COLUMNS,
  IssueColumnConfig,
  IssueGroupingOptionValue,
  normalizeIssueTableColumns,
} from '../../team-issues/team-issues-view-settings/issue-view-settings';

export type SprintViewMode = 'list' | 'table';

export type SprintViewSettings = {
  viewMode: SprintViewMode;
  subGrouping: IssueGroupingOptionValue;
  tableColumns: IssueColumnConfig[];
};

export const DEFAULT_SPRINT_VIEW_SETTINGS: SprintViewSettings = {
  viewMode: 'list',
  subGrouping: 'none',
  tableColumns: DEFAULT_ISSUE_TABLE_COLUMNS,
};

export function coerceSprintViewMode(value: unknown): SprintViewMode {
  return value === 'table' ? 'table' : 'list';
}

export function normalizeSprintViewSettings(
  value: unknown,
): SprintViewSettings {
  const settings =
    value && typeof value === 'object'
      ? (value as Partial<Record<keyof SprintViewSettings, unknown>>)
      : {};

  return {
    viewMode: coerceSprintViewMode(settings.viewMode),
    subGrouping: coerceIssueGroupingOptionValue(
      settings.subGrouping ?? DEFAULT_SPRINT_VIEW_SETTINGS.subGrouping,
    ),
    tableColumns: normalizeIssueTableColumns(settings.tableColumns),
  };
}
