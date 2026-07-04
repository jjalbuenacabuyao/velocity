import {
  coerceIssueGroupingOptionValue,
  IssueGroupingOptionValue,
} from '../../team-issues/team-issues-view-settings/issue-view-settings';

export type SprintViewSettings = {
  subGrouping: IssueGroupingOptionValue;
};

export const DEFAULT_SPRINT_VIEW_SETTINGS: SprintViewSettings = {
  subGrouping: 'none',
};

export function normalizeSprintViewSettings(
  value: unknown,
): SprintViewSettings {
  const settings =
    value && typeof value === 'object'
      ? (value as Partial<Record<keyof SprintViewSettings, unknown>>)
      : {};

  return {
    subGrouping: coerceIssueGroupingOptionValue(
      settings.subGrouping ?? DEFAULT_SPRINT_VIEW_SETTINGS.subGrouping,
    ),
  };
}
