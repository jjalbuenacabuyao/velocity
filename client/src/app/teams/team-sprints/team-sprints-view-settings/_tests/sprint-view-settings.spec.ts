import { DEFAULT_ISSUE_TABLE_COLUMNS } from '../../../team-issues/team-issues-view-settings/issue-view-settings';
import {
  coerceSprintViewMode,
  DEFAULT_SPRINT_VIEW_SETTINGS,
  normalizeSprintViewSettings,
} from '../sprint-view-settings';

describe('coerceSprintViewMode', () => {
  it('recognises only list and table', () => {
    expect(coerceSprintViewMode('table')).toBe('table');
    expect(coerceSprintViewMode('list')).toBe('list');
  });

  it('falls back to list for issue-only modes and junk', () => {
    // Sprints have no kanban or gantt view, so those must not leak through
    // from a saved issue view.
    expect(coerceSprintViewMode('kanban')).toBe('list');
    expect(coerceSprintViewMode('gantt')).toBe('list');
    expect(coerceSprintViewMode(undefined)).toBe('list');
  });
});

describe('normalizeSprintViewSettings', () => {
  it('produces the documented defaults for empty input', () => {
    expect(normalizeSprintViewSettings(undefined)).toEqual(
      DEFAULT_SPRINT_VIEW_SETTINGS,
    );
    expect(normalizeSprintViewSettings({})).toEqual(
      DEFAULT_SPRINT_VIEW_SETTINGS,
    );
    expect(normalizeSprintViewSettings([])).toEqual(
      DEFAULT_SPRINT_VIEW_SETTINGS,
    );
  });

  it('has no top-level grouping — sprints are the grouping', () => {
    expect('grouping' in normalizeSprintViewSettings({})).toBe(false);
  });

  it('keeps a fully specified settings object intact', () => {
    const settings = {
      ...DEFAULT_SPRINT_VIEW_SETTINGS,
      viewMode: 'table' as const,
      subGrouping: 'status' as const,
      sortField: 'priority' as const,
      sortDirection: 'desc' as const,
    };

    expect(normalizeSprintViewSettings(settings)).toEqual(settings);
  });

  it('coerces each field independently', () => {
    expect(
      normalizeSprintViewSettings({
        viewMode: 'kanban',
        subGrouping: 'nonsense',
        sortField: 'nonsense',
        sortDirection: 'nonsense',
      }),
    ).toEqual({
      ...DEFAULT_SPRINT_VIEW_SETTINGS,
      viewMode: 'list',
      subGrouping: 'none',
      sortField: 'created',
      sortDirection: 'asc',
    });
  });

  it('reuses the issue table column normalisation', () => {
    expect(normalizeSprintViewSettings({}).tableColumns).toEqual(
      DEFAULT_ISSUE_TABLE_COLUMNS,
    );

    const [first] = normalizeSprintViewSettings({
      tableColumns: [{ id: 'title', visible: false, width: 400 }],
    }).tableColumns;
    expect(first).toEqual({ id: 'title', visible: false, width: 400 });
  });

  it('is idempotent', () => {
    const once = normalizeSprintViewSettings({ viewMode: 'kanban' });

    expect(normalizeSprintViewSettings(once)).toEqual(once);
  });
});
