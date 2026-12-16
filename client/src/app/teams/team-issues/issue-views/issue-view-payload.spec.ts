import { IssueFilter } from '@_shared/types';
import {
  DEFAULT_ISSUE_LIST_FIELDS,
  DEFAULT_ISSUE_TABLE_COLUMNS,
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import {
  areIssueViewSettingsEqual,
  parseIssueViewPayload,
  serializeIssueViewPayload,
} from './issue-view-payload';

describe('parseIssueViewPayload', () => {
  it('round-trips a serialized payload', () => {
    const settings: IssueViewSettings = {
      ...DEFAULT_ISSUE_VIEW_SETTINGS,
      viewMode: 'kanban',
      grouping: 'priority',
      subGrouping: 'assignee',
    };
    const filters: IssueFilter[] = [
      { field: 'status', operator: 'isNot', values: ['a', 'b'] },
    ];

    const parsed = parseIssueViewPayload(
      serializeIssueViewPayload(settings, filters),
    );

    expect(parsed).toEqual({ settings, filters });
  });

  it('falls back to defaults for garbage JSON', () => {
    expect(parseIssueViewPayload('not json')).toEqual({
      settings: DEFAULT_ISSUE_VIEW_SETTINGS,
      filters: [],
    });
  });

  it('falls back to defaults for non-object JSON', () => {
    expect(parseIssueViewPayload('[1,2]')).toEqual({
      settings: DEFAULT_ISSUE_VIEW_SETTINGS,
      filters: [],
    });
  });

  it('normalizes unknown settings values', () => {
    const parsed = parseIssueViewPayload(
      JSON.stringify({ settings: { viewMode: 'weird', grouping: 42 } }),
    );

    expect(parsed.settings).toEqual({
      viewMode: 'list',
      grouping: 'none',
      subGrouping: 'none',
      sortField: 'created',
      sortDirection: 'asc',
      tableColumns: DEFAULT_ISSUE_TABLE_COLUMNS,
      listFields: DEFAULT_ISSUE_LIST_FIELDS,
    });
  });
});

describe('areIssueViewSettingsEqual', () => {
  it('compares all three fields', () => {
    expect(
      areIssueViewSettingsEqual(
        DEFAULT_ISSUE_VIEW_SETTINGS,
        DEFAULT_ISSUE_VIEW_SETTINGS,
      ),
    ).toBe(true);
    expect(
      areIssueViewSettingsEqual(DEFAULT_ISSUE_VIEW_SETTINGS, {
        ...DEFAULT_ISSUE_VIEW_SETTINGS,
        viewMode: 'kanban',
      }),
    ).toBe(false);
  });
});
