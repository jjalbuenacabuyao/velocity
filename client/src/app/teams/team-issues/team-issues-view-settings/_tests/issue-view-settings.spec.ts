import {
  coerceIssueGroupingOptionValue,
  coerceIssueSortDirection,
  coerceIssueSortField,
  coerceIssueViewMode,
  DEFAULT_ISSUE_LIST_FIELDS,
  DEFAULT_ISSUE_TABLE_COLUMNS,
  DEFAULT_ISSUE_VIEW_SETTINGS,
  ISSUE_COLUMN_META,
  ISSUE_LIST_FIELDS,
  ISSUE_TABLE_COLUMNS,
  normalizeIssueListFields,
  normalizeIssueTableColumns,
  normalizeIssueViewSettings,
} from '../issue-view-settings';

describe('coerceIssueViewMode', () => {
  it('accepts the known modes', () => {
    expect(coerceIssueViewMode('list')).toBe('list');
    expect(coerceIssueViewMode('kanban')).toBe('kanban');
    expect(coerceIssueViewMode('table')).toBe('table');
    expect(coerceIssueViewMode('gantt')).toBe('gantt');
  });

  it('migrates the legacy "board" spelling to kanban', () => {
    expect(coerceIssueViewMode('board')).toBe('kanban');
  });

  it('falls back to list for anything else', () => {
    expect(coerceIssueViewMode('weird')).toBe('list');
    expect(coerceIssueViewMode(undefined)).toBe('list');
    expect(coerceIssueViewMode(42)).toBe('list');
  });
});

describe('coerceIssueSortField', () => {
  it('accepts every declared sort field', () => {
    for (const field of [
      'manual',
      'created',
      'updated',
      'title',
      'status',
      'priority',
      'startDate',
      'dueDate',
      'assignee',
      'storyPoints',
    ]) {
      expect(coerceIssueSortField(field)).toBe(field);
    }
  });

  it('falls back to created for unknown values', () => {
    expect(coerceIssueSortField('nope')).toBe('created');
    expect(coerceIssueSortField(null)).toBe('created');
  });
});

describe('coerceIssueSortDirection', () => {
  it('only recognises desc, defaulting everything else to asc', () => {
    expect(coerceIssueSortDirection('desc')).toBe('desc');
    expect(coerceIssueSortDirection('asc')).toBe('asc');
    expect(coerceIssueSortDirection('sideways')).toBe('asc');
    expect(coerceIssueSortDirection(undefined)).toBe('asc');
  });
});

describe('coerceIssueGroupingOptionValue', () => {
  it('accepts declared groupings', () => {
    expect(coerceIssueGroupingOptionValue('status')).toBe('status');
    expect(coerceIssueGroupingOptionValue('dueDate')).toBe('dueDate');
  });

  it('falls back to none for unknown values', () => {
    expect(coerceIssueGroupingOptionValue('team')).toBe('none');
    expect(coerceIssueGroupingOptionValue(42)).toBe('none');
  });
});

describe('normalizeIssueTableColumns', () => {
  it('returns the full default set for non-array input', () => {
    expect(normalizeIssueTableColumns(undefined)).toEqual(
      DEFAULT_ISSUE_TABLE_COLUMNS,
    );
    expect(normalizeIssueTableColumns('nope')).toEqual(
      DEFAULT_ISSUE_TABLE_COLUMNS,
    );
  });

  it('preserves the stored order and appends anything new', () => {
    // A user who reordered columns before a new one shipped must keep their
    // order, with the newcomer appended rather than resetting the layout.
    const stored = normalizeIssueTableColumns([
      { id: 'title', visible: true, width: 400 },
      { id: 'key', visible: false, width: 88 },
    ]);

    expect(stored.slice(0, 2).map((column) => column.id)).toEqual([
      'title',
      'key',
    ]);
    expect(stored).toHaveLength(ISSUE_TABLE_COLUMNS.length);
    expect(new Set(stored.map((column) => column.id)).size).toBe(stored.length);
  });

  it('keeps stored visibility and width', () => {
    const [title] = normalizeIssueTableColumns([
      { id: 'title', visible: false, width: 400 },
    ]);

    expect(title).toEqual({ id: 'title', visible: false, width: 400 });
  });

  it('drops columns that are no longer in the registry', () => {
    const columns = normalizeIssueTableColumns([
      { id: 'retired-column', visible: true, width: 100 },
    ]);

    expect(columns.map((column) => column.id)).not.toContain('retired-column');
    expect(columns).toEqual(DEFAULT_ISSUE_TABLE_COLUMNS);
  });

  it('de-duplicates repeated column entries', () => {
    const columns = normalizeIssueTableColumns([
      { id: 'title', visible: true, width: 400 },
      { id: 'title', visible: false, width: 200 },
    ]);

    expect(columns.filter((column) => column.id === 'title')).toHaveLength(1);
    expect(columns[0].width).toBe(400);
  });

  it('rejects a width below the column minimum', () => {
    const meta = ISSUE_COLUMN_META.get('title')!;
    const [title] = normalizeIssueTableColumns([
      { id: 'title', visible: true, width: 1 },
    ]);

    expect(title.width).toBe(meta.defaultWidth);
  });

  it('falls back to defaults for malformed visibility or width', () => {
    const meta = ISSUE_COLUMN_META.get('title')!;
    const [title] = normalizeIssueTableColumns([
      { id: 'title', visible: 'yes', width: 'wide' },
    ]);

    expect(title.visible).toBe(meta.defaultVisible);
    expect(title.width).toBe(meta.defaultWidth);
  });
});

describe('normalizeIssueListFields', () => {
  it('returns the full default set for non-array input', () => {
    expect(normalizeIssueListFields(null)).toEqual(DEFAULT_ISSUE_LIST_FIELDS);
  });

  it('preserves stored order and visibility, appending new fields', () => {
    const fields = normalizeIssueListFields([
      { id: 'assignee', visible: false },
    ]);

    expect(fields[0]).toEqual({ id: 'assignee', visible: false });
    expect(fields).toHaveLength(ISSUE_LIST_FIELDS.length);
  });

  it('drops unknown fields and de-duplicates', () => {
    const fields = normalizeIssueListFields([
      { id: 'retired' },
      { id: 'tags', visible: false },
      { id: 'tags', visible: true },
    ]);

    expect(fields.map((field) => field.id)).not.toContain('retired');
    expect(fields.filter((field) => field.id === 'tags')).toHaveLength(1);
    expect(fields[0]).toEqual({ id: 'tags', visible: false });
  });
});

describe('normalizeIssueViewSettings', () => {
  it('produces the documented defaults for empty input', () => {
    expect(normalizeIssueViewSettings(undefined)).toEqual(
      DEFAULT_ISSUE_VIEW_SETTINGS,
    );
    expect(normalizeIssueViewSettings({})).toEqual(DEFAULT_ISSUE_VIEW_SETTINGS);
    expect(normalizeIssueViewSettings('nope')).toEqual(
      DEFAULT_ISSUE_VIEW_SETTINGS,
    );
  });

  it('keeps a fully specified settings object intact', () => {
    const settings = {
      ...DEFAULT_ISSUE_VIEW_SETTINGS,
      viewMode: 'table' as const,
      grouping: 'priority' as const,
      subGrouping: 'assignee' as const,
      sortField: 'dueDate' as const,
      sortDirection: 'desc' as const,
    };

    expect(normalizeIssueViewSettings(settings)).toEqual(settings);
  });

  it('coerces each field independently', () => {
    expect(
      normalizeIssueViewSettings({
        viewMode: 'board',
        grouping: 'nonsense',
        sortField: 'nonsense',
        sortDirection: 'nonsense',
      }),
    ).toEqual({
      ...DEFAULT_ISSUE_VIEW_SETTINGS,
      viewMode: 'kanban',
      grouping: 'none',
      sortField: 'created',
      sortDirection: 'asc',
    });
  });

  it('keeps grouping defaults only when the key is absent, not when invalid', () => {
    // `grouping` defaults to 'status', but an explicitly bad value falls all
    // the way through to 'none' — these are different outcomes on purpose.
    expect(normalizeIssueViewSettings({}).grouping).toBe('status');
    expect(normalizeIssueViewSettings({ grouping: 'bogus' }).grouping).toBe(
      'none',
    );
  });

  it('is idempotent', () => {
    const once = normalizeIssueViewSettings({ viewMode: 'board' });

    expect(normalizeIssueViewSettings(once)).toEqual(once);
  });
});
