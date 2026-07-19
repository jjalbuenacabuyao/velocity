import { IssueFilter, SPRINT_PAGE_FILTER_FIELDS } from '../../../libs/types';
import { normalizeIssueFilters } from '../../../libs/utils';
import {
  normalizeSprintViewSettings,
  SprintViewSettings,
} from '../team-sprints-view-settings/sprint-view-settings';

export type SprintViewPayload = {
  settings: SprintViewSettings;
  filters: IssueFilter[];
};

export function serializeSprintViewPayload(
  settings: SprintViewSettings,
  filters: IssueFilter[],
): string {
  return JSON.stringify({ settings, filters } satisfies SprintViewPayload);
}

export function parseSprintViewPayload(payload: string): SprintViewPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    parsed = {};
  }

  const raw =
    parsed && typeof parsed === 'object'
      ? (parsed as Partial<Record<keyof SprintViewPayload, unknown>>)
      : {};

  return {
    settings: normalizeSprintViewSettings(raw.settings),
    filters: normalizeIssueFilters(raw.filters, SPRINT_PAGE_FILTER_FIELDS),
  };
}

export function areSprintViewSettingsEqual(
  a: SprintViewSettings,
  b: SprintViewSettings,
): boolean {
  return (
    a.viewMode === b.viewMode &&
    a.subGrouping === b.subGrouping &&
    a.sortField === b.sortField &&
    a.sortDirection === b.sortDirection
  );
}
