import { IssueFilter } from '../../../libs/types';
import { normalizeIssueFilters } from '../../../libs/utils';
import {
  IssueViewSettings,
  normalizeIssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';

export type IssueViewPayload = {
  settings: IssueViewSettings;
  filters: IssueFilter[];
};

export function serializeIssueViewPayload(
  settings: IssueViewSettings,
  filters: IssueFilter[],
): string {
  return JSON.stringify({ settings, filters } satisfies IssueViewPayload);
}

export function parseIssueViewPayload(payload: string): IssueViewPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    parsed = {};
  }

  const raw =
    parsed && typeof parsed === 'object'
      ? (parsed as Partial<Record<keyof IssueViewPayload, unknown>>)
      : {};

  return {
    settings: normalizeIssueViewSettings(raw.settings),
    filters: normalizeIssueFilters(raw.filters),
  };
}

export function areIssueViewSettingsEqual(
  a: IssueViewSettings,
  b: IssueViewSettings,
): boolean {
  return (
    a.viewMode === b.viewMode &&
    a.grouping === b.grouping &&
    a.subGrouping === b.subGrouping &&
    a.sortField === b.sortField &&
    a.sortDirection === b.sortDirection
  );
}
