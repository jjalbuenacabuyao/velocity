import {
  Issue,
  IssueFilter,
  ISSUE_FILTER_FIELDS,
  NO_VALUE_FILTER_ID,
  SPRINT_PAGE_FILTER_FIELDS,
} from '../types';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
  filterIssues,
  normalizeIssueFilters,
} from './issue-filter';

function createIssue(overrides: Partial<Issue> = {}): Issue {
  return {
    id: 'issue-1',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdById: 'user-1',
    title: 'Test issue',
    description: '',
    issueKey: 'VEL-1',
    startDate: null,
    dueDate: null,
    order: 'a',
    assigneeId: null,
    priorityLevelId: null,
    projectId: null,
    sprintId: null,
    statusId: 'status-1',
    teamId: 'team-1',
    workspaceId: 'workspace-1',
    storyPoints: null,
    donePercentage: 0,
    tagIds: [],
    parentIssueId: null,
    subIssueIds: [],
    blockedByIssueIds: [],
    blockingIssueIds: [],
    ...overrides,
  };
}

describe('encodeIssueFilters', () => {
  it('encodes "is" filters with the in: prefix', () => {
    const encoded = encodeIssueFilters([
      { field: 'status', operator: 'is', values: ['a', 'b'] },
    ]);

    expect(encoded.status).toBe('in:a,b');
  });

  it('encodes "isNot" filters with the not: prefix', () => {
    const encoded = encodeIssueFilters([
      { field: 'assignee', operator: 'isNot', values: ['c'] },
    ]);

    expect(encoded.assignee).toBe('not:c');
  });

  it('returns null for every inactive field', () => {
    const encoded = encodeIssueFilters([
      { field: 'status', operator: 'is', values: ['a'] },
    ]);

    for (const field of ISSUE_FILTER_FIELDS) {
      if (field === 'status') continue;
      expect(encoded[field]).toBeNull();
    }
  });

  it('treats filters with no values as inactive', () => {
    const encoded = encodeIssueFilters([
      { field: 'tag', operator: 'is', values: [] },
    ]);

    expect(encoded.tag).toBeNull();
  });
});

describe('decodeIssueFilters', () => {
  it('round-trips encoded filters', () => {
    const filters: IssueFilter[] = [
      { field: 'status', operator: 'is', values: ['a', 'b'] },
      { field: 'assignee', operator: 'isNot', values: ['c'] },
    ];

    const encoded = encodeIssueFilters(filters);
    const raw = Object.fromEntries(
      Object.entries(encoded).filter(([, value]) => value !== null),
    ) as Record<string, string>;

    expect(decodeIssueFilters(raw)).toEqual(filters);
  });

  it('treats values without a recognized prefix as "is"', () => {
    expect(decodeIssueFilters({ status: 'a,b' })).toEqual([
      { field: 'status', operator: 'is', values: ['a', 'b'] },
    ]);
  });

  it('uses the first element of array-valued params', () => {
    expect(decodeIssueFilters({ status: ['in:a', 'in:b'] })).toEqual([
      { field: 'status', operator: 'is', values: ['a'] },
    ]);
  });

  it('drops empty values, duplicates, and zero-value filters', () => {
    expect(decodeIssueFilters({ status: 'in:a,,a,', tag: 'in:,' })).toEqual([
      { field: 'status', operator: 'is', values: ['a'] },
    ]);
  });

  it('ignores unknown params and disallowed fields', () => {
    const decoded = decodeIssueFilters(
      { sprint: 'in:a', status: 'in:b', view: 'list' },
      SPRINT_PAGE_FILTER_FIELDS,
    );

    expect(decoded).toEqual([
      { field: 'status', operator: 'is', values: ['b'] },
    ]);
  });

  it('orders output by field declaration order', () => {
    const decoded = decodeIssueFilters({ tag: 'in:t', status: 'in:s' });

    expect(decoded.map((filter) => filter.field)).toEqual(['status', 'tag']);
  });
});

describe('areIssueFiltersEqual', () => {
  it('returns true for identical filter lists', () => {
    const a: IssueFilter[] = [
      { field: 'status', operator: 'is', values: ['a'] },
    ];
    const b: IssueFilter[] = [
      { field: 'status', operator: 'is', values: ['a'] },
    ];

    expect(areIssueFiltersEqual(a, b)).toBe(true);
  });

  it('returns false when operator or values differ', () => {
    const base: IssueFilter[] = [
      { field: 'status', operator: 'is', values: ['a'] },
    ];

    expect(
      areIssueFiltersEqual(base, [
        { field: 'status', operator: 'isNot', values: ['a'] },
      ]),
    ).toBe(false);
    expect(
      areIssueFiltersEqual(base, [
        { field: 'status', operator: 'is', values: ['a', 'b'] },
      ]),
    ).toBe(false);
  });
});

describe('normalizeIssueFilters', () => {
  it('returns empty for non-arrays', () => {
    expect(normalizeIssueFilters(undefined)).toEqual([]);
    expect(normalizeIssueFilters('x')).toEqual([]);
  });

  it('drops unknown fields and coerces bad operators', () => {
    const result = normalizeIssueFilters([
      { field: 'bogus', operator: 'is', values: ['a'] },
      { field: 'status', operator: 'between', values: ['a'] },
    ]);

    expect(result).toEqual([
      { field: 'status', operator: 'is', values: ['a'] },
    ]);
  });

  it('dedupes values, drops non-strings, and keeps one filter per field', () => {
    const result = normalizeIssueFilters([
      { field: 'tag', operator: 'isNot', values: ['t1', 't1', 7, ''] },
      { field: 'tag', operator: 'is', values: ['t2'] },
    ]);

    expect(result).toEqual([
      { field: 'tag', operator: 'isNot', values: ['t1'] },
    ]);
  });

  it('drops filters without usable values', () => {
    expect(
      normalizeIssueFilters([{ field: 'status', operator: 'is', values: [] }]),
    ).toEqual([]);
  });

  it('drops disallowed fields', () => {
    const result = normalizeIssueFilters(
      [{ field: 'sprint', operator: 'is', values: ['a'] }],
      SPRINT_PAGE_FILTER_FIELDS,
    );

    expect(result).toEqual([]);
  });
});

describe('filterIssues', () => {
  it('returns the same array reference when no filters are active', () => {
    const issues = [createIssue()];

    expect(filterIssues(issues, [])).toBe(issues);
    expect(
      filterIssues(issues, [{ field: 'status', operator: 'is', values: [] }]),
    ).toBe(issues);
  });

  it('filters by status with "is"', () => {
    const issues = [
      createIssue({ id: '1', statusId: 'a' }),
      createIssue({ id: '2', statusId: 'b' }),
    ];

    const result = filterIssues(issues, [
      { field: 'status', operator: 'is', values: ['a'] },
    ]);

    expect(result.map((issue) => issue.id)).toEqual(['1']);
  });

  it('filters by status with "isNot"', () => {
    const issues = [
      createIssue({ id: '1', statusId: 'a' }),
      createIssue({ id: '2', statusId: 'b' }),
    ];

    const result = filterIssues(issues, [
      { field: 'status', operator: 'isNot', values: ['a'] },
    ]);

    expect(result.map((issue) => issue.id)).toEqual(['2']);
  });

  it('matches null values via the none sentinel', () => {
    const issues = [
      createIssue({ id: '1', assigneeId: null }),
      createIssue({ id: '2', assigneeId: 'user-2' }),
    ];

    const result = filterIssues(issues, [
      { field: 'assignee', operator: 'is', values: [NO_VALUE_FILTER_ID] },
    ]);

    expect(result.map((issue) => issue.id)).toEqual(['1']);
  });

  it('matches tags with "includes any of" and negates with "includes none of"', () => {
    const issues = [
      createIssue({ id: '1', tagIds: ['t1', 't2'] }),
      createIssue({ id: '2', tagIds: ['t3'] }),
      createIssue({ id: '3', tagIds: [] }),
    ];
    const values = ['t1', 't3'];

    const anyOf = filterIssues(issues, [
      { field: 'tag', operator: 'is', values },
    ]);
    const noneOf = filterIssues(issues, [
      { field: 'tag', operator: 'isNot', values },
    ]);

    expect(anyOf.map((issue) => issue.id)).toEqual(['1', '2']);
    expect(noneOf.map((issue) => issue.id)).toEqual(['3']);
  });

  it('combines multiple filters with AND', () => {
    const issues = [
      createIssue({ id: '1', statusId: 'a', assigneeId: 'u1' }),
      createIssue({ id: '2', statusId: 'a', assigneeId: 'u2' }),
      createIssue({ id: '3', statusId: 'b', assigneeId: 'u1' }),
    ];

    const result = filterIssues(issues, [
      { field: 'status', operator: 'is', values: ['a'] },
      { field: 'assignee', operator: 'is', values: ['u1'] },
    ]);

    expect(result.map((issue) => issue.id)).toEqual(['1']);
  });
});
