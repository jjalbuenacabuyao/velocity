export type IssueGroupingOptionValue =
  | 'none'
  | 'status'
  | 'priority'
  | 'assignee'
  | 'project'
  | 'sprint'
  | 'team'
  | 'tag'
  | 'dueDate'
  | 'startDate';

export type IssueGroupingOption = {
  label: string;
  value: IssueGroupingOptionValue;
};

export type IssueViewMode = 'list' | 'kanban' | 'table' | 'gantt' | 'calendar';

export type IssueSortField =
  | 'manual'
  | 'created'
  | 'updated'
  | 'title'
  | 'status'
  | 'priority'
  | 'startDate'
  | 'dueDate'
  | 'assignee'
  | 'storyPoints';

export type IssueSortDirection = 'asc' | 'desc';

export type IssueSortOption = {
  label: string;
  value: IssueSortField;
};

export const CUSTOM_COLUMN_PREFIX = 'custom:';

/** The column of a custom field, by the field's ID. */
export type CustomColumnId = `${typeof CUSTOM_COLUMN_PREFIX}${string}`;

/** The custom field a column shows, or null when it is a built-in one. */
export function customColumnFieldId(id: unknown): string | null {
  return typeof id === 'string' && id.startsWith(CUSTOM_COLUMN_PREFIX)
    ? id.slice(CUSTOM_COLUMN_PREFIX.length)
    : null;
}

export type IssueColumnId =
  | CustomColumnId
  | 'key'
  | 'title'
  | 'status'
  | 'priority'
  | 'assignee'
  | 'tags'
  | 'dueDate'
  | 'startDate'
  | 'sprint'
  | 'project'
  | 'milestone';

export type IssueColumnConfig = {
  id: IssueColumnId;
  visible: boolean;
  width: number;
};

export const ISSUE_TABLE_COLUMNS: {
  id: IssueColumnId;
  label: string;
  defaultWidth: number;
  defaultVisible: boolean;
  minWidth: number;
}[] = [
  {
    id: 'key',
    label: 'Key',
    defaultWidth: 88,
    defaultVisible: true,
    minWidth: 64,
  },
  {
    id: 'title',
    label: 'Title',
    defaultWidth: 360,
    defaultVisible: true,
    minWidth: 120,
  },
  {
    id: 'status',
    label: 'Status',
    defaultWidth: 140,
    defaultVisible: true,
    minWidth: 80,
  },
  {
    id: 'priority',
    label: 'Priority',
    defaultWidth: 120,
    defaultVisible: true,
    minWidth: 80,
  },
  {
    id: 'assignee',
    label: 'Assignee',
    defaultWidth: 160,
    defaultVisible: true,
    minWidth: 80,
  },
  {
    id: 'dueDate',
    label: 'Due date',
    defaultWidth: 120,
    defaultVisible: true,
    minWidth: 80,
  },
  {
    id: 'tags',
    label: 'Tags',
    defaultWidth: 200,
    defaultVisible: false,
    minWidth: 120,
  },
  {
    id: 'startDate',
    label: 'Start date',
    defaultWidth: 120,
    defaultVisible: false,
    minWidth: 80,
  },
  {
    id: 'sprint',
    label: 'Sprint',
    defaultWidth: 150,
    defaultVisible: false,
    minWidth: 80,
  },
  {
    id: 'project',
    label: 'Project',
    defaultWidth: 170,
    defaultVisible: false,
    minWidth: 80,
  },
  {
    id: 'milestone',
    label: 'Milestone',
    defaultWidth: 170,
    defaultVisible: false,
    minWidth: 80,
  },
];

export const ISSUE_COLUMN_META = new Map(
  ISSUE_TABLE_COLUMNS.map((column) => [column.id, column]),
);

const CUSTOM_COLUMN_META = {
  defaultWidth: 150,
  defaultVisible: false,
  minWidth: 80,
};

// Whether a custom field is still there is for whoever shows the column to ask.
export function issueColumnMeta(id: unknown) {
  return customColumnFieldId(id) === null
    ? ISSUE_COLUMN_META.get(id as IssueColumnId)
    : CUSTOM_COLUMN_META;
}

export const DEFAULT_ISSUE_TABLE_COLUMNS: IssueColumnConfig[] =
  ISSUE_TABLE_COLUMNS.map((column) => ({
    id: column.id,
    visible: column.defaultVisible,
    width: column.defaultWidth,
  }));

export type IssueListFieldId =
  'assignee' | 'tags' | 'sprint' | 'project' | 'startDate' | 'dueDate';

export type IssueListFieldConfig = {
  id: IssueListFieldId;
  visible: boolean;
};

export const ISSUE_LIST_FIELDS: {
  id: IssueListFieldId;
  label: string;
  defaultVisible: boolean;
}[] = [
  { id: 'tags', label: 'Tags', defaultVisible: true },
  { id: 'sprint', label: 'Sprint', defaultVisible: true },
  { id: 'project', label: 'Project', defaultVisible: true },
  { id: 'startDate', label: 'Start date', defaultVisible: true },
  { id: 'dueDate', label: 'Due date', defaultVisible: true },
  { id: 'assignee', label: 'Assignee', defaultVisible: true },
];

export const ISSUE_LIST_FIELD_META = new Map(
  ISSUE_LIST_FIELDS.map((field) => [field.id, field]),
);

export const DEFAULT_ISSUE_LIST_FIELDS: IssueListFieldConfig[] =
  ISSUE_LIST_FIELDS.map((field) => ({
    id: field.id,
    visible: field.defaultVisible,
  }));

export type IssueViewSettings = {
  viewMode: IssueViewMode;
  grouping: IssueGroupingOptionValue;
  subGrouping: IssueGroupingOptionValue;
  sortField: IssueSortField;
  sortDirection: IssueSortDirection;
  tableColumns: IssueColumnConfig[];
  listFields: IssueListFieldConfig[];
};

export const DEFAULT_ISSUE_VIEW_SETTINGS: IssueViewSettings = {
  viewMode: 'list',
  grouping: 'status',
  subGrouping: 'none',
  sortField: 'created',
  sortDirection: 'asc',
  tableColumns: DEFAULT_ISSUE_TABLE_COLUMNS,
  listFields: DEFAULT_ISSUE_LIST_FIELDS,
};

const ISSUE_SORT_FIELDS: IssueSortField[] = [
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
];

export function coerceIssueSortField(value: unknown): IssueSortField {
  return ISSUE_SORT_FIELDS.includes(value as IssueSortField)
    ? (value as IssueSortField)
    : 'created';
}

export function coerceIssueSortDirection(value: unknown): IssueSortDirection {
  return value === 'desc' ? 'desc' : 'asc';
}

export function coerceIssueViewMode(value: unknown): IssueViewMode {
  if (value === 'kanban' || value === 'board') return 'kanban';
  if (value === 'table') return 'table';
  if (value === 'gantt') return 'gantt';
  if (value === 'calendar') return 'calendar';

  return 'list';
}

export function normalizeIssueTableColumns(
  value: unknown,
): IssueColumnConfig[] {
  const stored = Array.isArray(value)
    ? (value as Partial<IssueColumnConfig>[])
    : [];

  const byId = new Map(
    stored
      .filter((column) => column && issueColumnMeta(column.id) !== undefined)
      .map((column) => [column.id as IssueColumnId, column]),
  );

  const normalized: IssueColumnConfig[] = [];

  for (const column of stored) {
    const id = column?.id as IssueColumnId | undefined;
    const meta = issueColumnMeta(id);
    if (!id || !meta || normalized.some((c) => c.id === id)) continue;

    normalized.push({
      id,
      visible:
        typeof column?.visible === 'boolean'
          ? column.visible
          : meta.defaultVisible,
      width:
        typeof column?.width === 'number' && column.width >= meta.minWidth
          ? column.width
          : meta.defaultWidth,
    });
  }

  for (const meta of ISSUE_TABLE_COLUMNS) {
    if (byId.has(meta.id)) continue;
    normalized.push({
      id: meta.id,
      visible: meta.defaultVisible,
      width: meta.defaultWidth,
    });
  }

  return normalized;
}

export function normalizeIssueListFields(
  value: unknown,
): IssueListFieldConfig[] {
  const stored = Array.isArray(value)
    ? (value as Partial<IssueListFieldConfig>[])
    : [];

  const byId = new Map(
    stored
      .filter(
        (field) =>
          field && ISSUE_LIST_FIELD_META.has(field.id as IssueListFieldId),
      )
      .map((field) => [field.id as IssueListFieldId, field]),
  );

  const normalized: IssueListFieldConfig[] = [];

  for (const field of stored) {
    const id = field?.id as IssueListFieldId | undefined;
    if (
      !id ||
      !ISSUE_LIST_FIELD_META.has(id) ||
      normalized.some((f) => f.id === id)
    ) {
      continue;
    }

    const meta = ISSUE_LIST_FIELD_META.get(id)!;
    normalized.push({
      id,
      visible:
        typeof field?.visible === 'boolean'
          ? field.visible
          : meta.defaultVisible,
    });
  }

  for (const meta of ISSUE_LIST_FIELDS) {
    if (byId.has(meta.id)) continue;
    normalized.push({ id: meta.id, visible: meta.defaultVisible });
  }

  // The avatar is always at the far right of a list row, whatever order was saved.
  return normalized.sort(
    (a, b) => Number(a.id === 'assignee') - Number(b.id === 'assignee'),
  );
}

const ISSUE_GROUPING_OPTION_VALUES: IssueGroupingOptionValue[] = [
  'none',
  'status',
  'priority',
  'assignee',
  'project',
  'sprint',
  'team',
  'tag',
  'dueDate',
  'startDate',
];

export function coerceIssueGroupingOptionValue(
  value: unknown,
): IssueGroupingOptionValue {
  return ISSUE_GROUPING_OPTION_VALUES.includes(
    value as IssueGroupingOptionValue,
  )
    ? (value as IssueGroupingOptionValue)
    : 'none';
}

export function normalizeIssueViewSettings(value: unknown): IssueViewSettings {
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
    sortField: coerceIssueSortField(
      settings.sortField ?? DEFAULT_ISSUE_VIEW_SETTINGS.sortField,
    ),
    sortDirection: coerceIssueSortDirection(
      settings.sortDirection ?? DEFAULT_ISSUE_VIEW_SETTINGS.sortDirection,
    ),
    tableColumns: normalizeIssueTableColumns(settings.tableColumns),
    listFields: normalizeIssueListFields(settings.listFields),
  };
}
