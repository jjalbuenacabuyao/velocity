import { IssueFilter } from '@_shared/types';
import { DEFAULT_SPRINT_VIEW_SETTINGS } from '../../team-sprints-view-settings/sprint-view-settings';
import {
  areSprintViewSettingsEqual,
  parseSprintViewPayload,
  serializeSprintViewPayload,
} from '../sprint-view-payload';

describe('parseSprintViewPayload', () => {
  it('round-trips a serialized payload', () => {
    const settings = {
      ...DEFAULT_SPRINT_VIEW_SETTINGS,
      viewMode: 'table' as const,
      subGrouping: 'status' as const,
    };
    const filters: IssueFilter[] = [
      { field: 'status', operator: 'isNot', values: ['a', 'b'] },
    ];

    expect(
      parseSprintViewPayload(serializeSprintViewPayload(settings, filters)),
    ).toEqual({ settings, filters });
  });

  it('falls back to defaults for garbage or non-object JSON', () => {
    const fallback = {
      settings: DEFAULT_SPRINT_VIEW_SETTINGS,
      filters: [],
    };

    expect(parseSprintViewPayload('not json')).toEqual(fallback);
    expect(parseSprintViewPayload('[1,2]')).toEqual(fallback);
    expect(parseSprintViewPayload('null')).toEqual(fallback);
    expect(parseSprintViewPayload('')).toEqual(fallback);
  });

  it('normalizes unknown settings values', () => {
    const parsed = parseSprintViewPayload(
      JSON.stringify({ settings: { viewMode: 'kanban', subGrouping: 42 } }),
    );

    expect(parsed.settings).toEqual({
      ...DEFAULT_SPRINT_VIEW_SETTINGS,
      viewMode: 'list',
      subGrouping: 'none',
    });
  });

  it('drops a sprint filter — the page is already grouped by sprint', () => {
    const parsed = parseSprintViewPayload(
      JSON.stringify({
        filters: [
          { field: 'sprint', operator: 'is', values: ['sp-1'] },
          { field: 'status', operator: 'is', values: ['s-1'] },
        ],
      }),
    );

    expect(parsed.filters).toEqual([
      { field: 'status', operator: 'is', values: ['s-1'] },
    ]);
  });

  it('discards malformed filter entries', () => {
    const parsed = parseSprintViewPayload(
      JSON.stringify({ filters: [{ field: 'status', values: [] }, 'junk'] }),
    );

    expect(parsed.filters).toEqual([]);
  });
});

describe('areSprintViewSettingsEqual', () => {
  it('accepts identical settings', () => {
    expect(
      areSprintViewSettingsEqual(DEFAULT_SPRINT_VIEW_SETTINGS, {
        ...DEFAULT_SPRINT_VIEW_SETTINGS,
      }),
    ).toBe(true);
  });

  it('compares view mode, sub-grouping, sort field and direction', () => {
    for (const change of [
      { viewMode: 'table' as const },
      { subGrouping: 'status' as const },
      { sortField: 'title' as const },
      { sortDirection: 'desc' as const },
    ]) {
      expect(
        areSprintViewSettingsEqual(DEFAULT_SPRINT_VIEW_SETTINGS, {
          ...DEFAULT_SPRINT_VIEW_SETTINGS,
          ...change,
        }),
      ).toBe(false);
    }
  });

  it('ignores table column layout', () => {
    // Column widths change on every drag; treating them as a view change would
    // mark a saved view dirty constantly.
    expect(
      areSprintViewSettingsEqual(DEFAULT_SPRINT_VIEW_SETTINGS, {
        ...DEFAULT_SPRINT_VIEW_SETTINGS,
        tableColumns: [],
      }),
    ).toBe(true);
  });
});
