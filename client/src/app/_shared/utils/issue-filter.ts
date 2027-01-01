import {
  lucideCircleDashed,
  lucideFolder,
  lucideIterationCw,
  lucideCircleUser,
  lucideSignalHigh,
  lucideTag,
  lucideMilestone,
  lucideSlidersHorizontal,
  lucideCalendarArrowUp,
  lucideCalendarClock,
  lucideCalendarRange,
} from '@ng-icons/lucide';
import {
  Issue,
  IssueFilter,
  IssueFilterField,
  IssueFilterOperator,
  IssueQueryFilter,
  IssueQueryFilterField,
  ISSUE_FILTER_FIELDS,
  NO_VALUE_FILTER_ID,
} from '@_shared/types';
import { matchesDateValue, matchesQuarterValue } from './issue-date-filter';

export type IssueFilterFieldMeta = {
  label: string;
  pluralLabel: string;
  icon: string;
};

export const issueFilterFieldMeta: Record<
  IssueFilterField,
  IssueFilterFieldMeta
> = {
  status: {
    label: 'Status',
    pluralLabel: 'statuses',
    icon: lucideCircleDashed,
  },
  priority: {
    label: 'Priority',
    pluralLabel: 'priorities',
    icon: lucideSignalHigh,
  },
  assignee: {
    label: 'Assignee',
    pluralLabel: 'assignees',
    icon: lucideCircleUser,
  },
  tag: {
    label: 'Label',
    pluralLabel: 'labels',
    icon: lucideTag,
  },
  project: {
    label: 'Project',
    pluralLabel: 'projects',
    icon: lucideFolder,
  },
  milestone: {
    label: 'Milestone',
    pluralLabel: 'milestones',
    icon: lucideMilestone,
  },
  sprint: {
    label: 'Sprint',
    pluralLabel: 'sprints',
    icon: lucideIterationCw,
  },
  startDate: {
    label: 'Start date',
    pluralLabel: 'start dates',
    icon: lucideCalendarArrowUp,
  },
  dueDate: {
    label: 'Due date',
    pluralLabel: 'due dates',
    icon: lucideCalendarClock,
  },
  quarter: {
    label: 'Quarter',
    pluralLabel: 'quarters',
    icon: lucideCalendarRange,
  },
  customField: {
    label: 'Custom field',
    pluralLabel: 'values',
    icon: lucideSlidersHorizontal,
  },
};

const OPERATOR_PREFIXES: Record<IssueFilterOperator, string> = {
  is: 'in',
  isNot: 'not',
};

export function encodeIssueFilters(
  filters: IssueQueryFilter[],
): Record<IssueFilterField, string | null> {
  const params = {} as Record<IssueFilterField, string | null>;

  for (const field of ISSUE_FILTER_FIELDS) {
    const filter = filters.find(
      (candidate) => candidate.field === field && candidate.values.length > 0,
    );

    params[field] = filter
      ? `${OPERATOR_PREFIXES[filter.operator]}:${filter.values.join(',')}`
      : null;
  }

  return params;
}

export function decodeIssueFilters(
  rawQueryParams: Partial<Record<string, string | string[]>>,
  allowedFields: readonly IssueFilterField[] = ISSUE_FILTER_FIELDS,
): IssueFilter[] {
  const filters: IssueFilter[] = [];

  for (const field of ISSUE_FILTER_FIELDS) {
    if (!allowedFields.includes(field)) continue;

    const raw = rawQueryParams[field];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value) continue;

    let operator: IssueFilterOperator = 'is';
    let rawValues = value;

    if (value.startsWith('in:')) {
      rawValues = value.slice('in:'.length);
    } else if (value.startsWith('not:')) {
      operator = 'isNot';
      rawValues = value.slice('not:'.length);
    }

    const values = [...new Set(rawValues.split(',').filter((id) => id !== ''))];
    if (values.length === 0) continue;

    filters.push({ field, operator, values });
  }

  return filters;
}

export function areIssueFiltersEqual(
  a: IssueFilter[],
  b: IssueFilter[],
): boolean {
  if (a.length !== b.length) return false;

  return a.every((filter, index) => {
    const other = b[index];

    return (
      filter.field === other.field &&
      filter.operator === other.operator &&
      filter.values.length === other.values.length &&
      filter.values.every((value, valueIndex) => {
        return value === other.values[valueIndex];
      })
    );
  });
}

export function normalizeIssueFilters(
  value: unknown,
  allowedFields: readonly IssueFilterField[] = ISSUE_FILTER_FIELDS,
): IssueFilter[] {
  if (!Array.isArray(value)) return [];

  const filters: IssueFilter[] = [];

  for (const field of ISSUE_FILTER_FIELDS) {
    if (!allowedFields.includes(field)) continue;

    const candidate = value.find(
      (entry): entry is Partial<Record<keyof IssueFilter, unknown>> =>
        !!entry &&
        typeof entry === 'object' &&
        Reflect.get(entry, 'field') === field,
    );
    if (!candidate) continue;

    const values = Array.isArray(candidate.values)
      ? [
          ...new Set(
            candidate.values.filter(
              (id): id is string => typeof id === 'string' && id !== '',
            ),
          ),
        ]
      : [];
    if (values.length === 0) continue;

    const operator: IssueFilterOperator =
      candidate.operator === 'isNot' ? 'isNot' : 'is';

    filters.push({ field, operator, values });
  }

  return filters;
}

// Server-side counterpart of encodeIssueFilters: same `in:`/`not:` token
// representation, flattened into a plain query-param object (plus `search`)
// for the paginated list/summary endpoints. The server parses the identical
// tokens (helpers.ParseIssueFilters), so this stays a mirror of the client
// codec rather than a second representation.
export function encodeIssueQueryParams(
  filters: IssueQueryFilter[],
  search: string,
): Record<string, string> {
  const encoded = encodeIssueFilters(filters);
  const params: Record<string, string> = {};

  for (const field of ISSUE_FILTER_FIELDS) {
    const value = encoded[field];
    if (value) params[field] = value;
  }

  const team = filters.find((filter) => filter.field === 'team');
  if (team) params['team'] = `in:${team.values.join(',')}`;

  const term = search.trim();
  if (term) params['search'] = term;

  return params;
}

export function withGroupFilter(
  filters: IssueQueryFilter[],
  field: IssueQueryFilterField,
  value: string,
): IssueQueryFilter[] {
  return [
    ...filters.filter((filter) => filter.field !== field),
    { field, operator: 'is', values: [value] },
  ];
}

export function filterIssues(issues: Issue[], filters: IssueFilter[]): Issue[] {
  const activeFilters = filters.filter((filter) => filter.values.length > 0);
  if (activeFilters.length === 0) return issues;

  const predicates = activeFilters.map((filter) => {
    const values = new Set(filter.values);
    const matches = (issue: Issue) => {
      switch (filter.field) {
        case 'status':
          return values.has(issue.statusId);
        case 'priority':
          return values.has(issue.priorityLevelId ?? NO_VALUE_FILTER_ID);
        case 'assignee':
          return values.has(issue.assigneeId ?? NO_VALUE_FILTER_ID);
        case 'project':
          return values.has(issue.projectId ?? NO_VALUE_FILTER_ID);
        case 'milestone':
          return values.has(issue.milestoneId ?? NO_VALUE_FILTER_ID);
        case 'sprint':
          return values.has(issue.sprintId ?? NO_VALUE_FILTER_ID);
        case 'tag':
          return issue.tagIds.length > 0
            ? issue.tagIds.some((tagId) => values.has(tagId))
            : values.has(NO_VALUE_FILTER_ID);
        case 'startDate':
          return filter.values.some((value) =>
            matchesDateValue(issue.startDate, value),
          );
        case 'dueDate':
          return filter.values.some((value) =>
            matchesDateValue(issue.dueDate, value),
          );
        case 'quarter':
          return filter.values.some((value) =>
            matchesQuarterValue(issue.dueDate, value),
          );
        case 'customField':
          return matchesCustomFields(issue, filter.values);
      }
    };

    return filter.operator === 'is'
      ? matches
      : (issue: Issue) => !matches(issue);
  });

  return issues.filter((issue) =>
    predicates.every((predicate) => predicate(issue)),
  );
}

/** The value of a custom field as a filter has it. */
export function customFieldFilterValue(fieldId: string, value: string): string {
  return `${fieldId}:${value}`;
}

// Any of the values picked for a field will do, but every field must have one.
function matchesCustomFields(issue: Issue, tokens: string[]): boolean {
  const valuesByField = new Map<string, string[]>();
  for (const token of tokens) {
    const at = token.indexOf(':');
    const fieldId = token.slice(0, at);
    valuesByField.set(fieldId, [
      ...(valuesByField.get(fieldId) ?? []),
      token.slice(at + 1),
    ]);
  }

  return [...valuesByField].every(([fieldId, values]) =>
    values.includes(issue.customFields[fieldId] ?? NO_VALUE_FILTER_ID),
  );
}
