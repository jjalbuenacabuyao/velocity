import { ISSUE_FILTER_FIELDS, IssueFilter } from '@_shared/types';
import { makeIssue } from '@testing/fixtures';
import { freezeClock } from '@testing/time';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
  encodeIssueQueryParams,
  filterIssues,
  issueFilterFieldMeta,
  normalizeIssueFilters,
  withGroupFilter,
} from '../issue-filter';

const NOW = '2026-07-15T12:00:00.000Z';

beforeEach(() => freezeClock(NOW));

describe('issueFilterFieldMeta', () => {
  it('describes every filterable field', () => {
    for (const field of ISSUE_FILTER_FIELDS) {
      const meta = issueFilterFieldMeta[field];

      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.pluralLabel.length).toBeGreaterThan(0);
      expect(meta.icon.length).toBeGreaterThan(0);
    }
  });
});

describe('encodeIssueFilters', () => {
  it('encodes an "is" filter with the in: prefix', () => {
    const encoded = encodeIssueFilters([
      { field: 'status', operator: 'is', values: ['a', 'b'] },
    ]);

    expect(encoded.status).toBe('in:a,b');
  });

  it('encodes an "isNot" filter with the not: prefix', () => {
    const encoded = encodeIssueFilters([
      { field: 'assignee', operator: 'isNot', values: ['u1'] },
    ]);

    expect(encoded.assignee).toBe('not:u1');
  });

  it('nulls out every field with no active filter', () => {
    const encoded = encodeIssueFilters([
      { field: 'status', operator: 'is', values: ['a'] },
    ]);

    expect(Object.keys(encoded).sort()).toEqual(
      [...ISSUE_FILTER_FIELDS].sort(),
    );
    expect(encoded.priority).toBeNull();
    expect(encoded.tag).toBeNull();
  });

  it('treats a filter with no values as absent', () => {
    expect(
      encodeIssueFilters([{ field: 'status', operator: 'is', values: [] }])
        .status,
    ).toBeNull();
  });
});

describe('decodeIssueFilters', () => {
  it('decodes both operator prefixes', () => {
    expect(decodeIssueFilters({ status: 'in:a,b', tag: 'not:t1' })).toEqual([
      { field: 'status', operator: 'is', values: ['a', 'b'] },
      { field: 'tag', operator: 'isNot', values: ['t1'] },
    ]);
  });

  it('treats an unprefixed value as "is"', () => {
    expect(decodeIssueFilters({ status: 'a,b' })).toEqual([
      { field: 'status', operator: 'is', values: ['a', 'b'] },
    ]);
  });

  it('takes the first entry when a param repeats', () => {
    expect(decodeIssueFilters({ status: ['in:a', 'in:b'] })).toEqual([
      { field: 'status', operator: 'is', values: ['a'] },
    ]);
  });

  it('drops empty segments and de-duplicates values', () => {
    expect(decodeIssueFilters({ status: 'in:a,,b,a' })).toEqual([
      { field: 'status', operator: 'is', values: ['a', 'b'] },
    ]);
  });

  it('skips params that decode to nothing', () => {
    expect(
      decodeIssueFilters({ status: '', priority: 'in:', tag: 'not:,' }),
    ).toEqual([]);
  });

  it('ignores fields outside the allowed set', () => {
    expect(
      decodeIssueFilters({ status: 'in:a', sprint: 'in:s1' }, ['status']),
    ).toEqual([{ field: 'status', operator: 'is', values: ['a'] }]);
  });

  it('ignores unknown query params entirely', () => {
    expect(decodeIssueFilters({ nonsense: 'in:a' })).toEqual([]);
  });

  it('emits filters in canonical field order regardless of param order', () => {
    const decoded = decodeIssueFilters({ tag: 'in:t1', status: 'in:a' });

    expect(decoded.map((filter) => filter.field)).toEqual(['status', 'tag']);
  });

  it('round-trips whatever encodeIssueFilters produced', () => {
    const filters: IssueFilter[] = [
      { field: 'status', operator: 'is', values: ['a', 'b'] },
      { field: 'assignee', operator: 'isNot', values: ['u1'] },
    ];

    const encoded = encodeIssueFilters(filters);
    const params = Object.fromEntries(
      Object.entries(encoded).filter(([, value]) => value !== null),
    ) as Record<string, string>;

    expect(decodeIssueFilters(params)).toEqual(filters);
  });
});

describe('areIssueFiltersEqual', () => {
  const filters: IssueFilter[] = [
    { field: 'status', operator: 'is', values: ['a'] },
  ];

  it('accepts structurally identical lists', () => {
    expect(areIssueFiltersEqual(filters, structuredClone(filters))).toBe(true);
    expect(areIssueFiltersEqual([], [])).toBe(true);
  });

  it('rejects differing length, field, operator or values', () => {
    expect(areIssueFiltersEqual(filters, [])).toBe(false);
    expect(
      areIssueFiltersEqual(filters, [
        { field: 'tag', operator: 'is', values: ['a'] },
      ]),
    ).toBe(false);
    expect(
      areIssueFiltersEqual(filters, [
        { field: 'status', operator: 'isNot', values: ['a'] },
      ]),
    ).toBe(false);
    expect(
      areIssueFiltersEqual(filters, [
        { field: 'status', operator: 'is', values: ['b'] },
      ]),
    ).toBe(false);
    expect(
      areIssueFiltersEqual(filters, [
        { field: 'status', operator: 'is', values: ['a', 'b'] },
      ]),
    ).toBe(false);
  });

  it('is order-sensitive on values', () => {
    expect(
      areIssueFiltersEqual(
        [{ field: 'status', operator: 'is', values: ['a', 'b'] }],
        [{ field: 'status', operator: 'is', values: ['b', 'a'] }],
      ),
    ).toBe(false);
  });
});

describe('normalizeIssueFilters', () => {
  it('returns nothing for non-array input', () => {
    expect(normalizeIssueFilters(undefined)).toEqual([]);
    expect(normalizeIssueFilters(null)).toEqual([]);
    expect(normalizeIssueFilters('nope')).toEqual([]);
    expect(normalizeIssueFilters({ field: 'status' })).toEqual([]);
  });

  it('keeps well-formed entries and canonicalises their order', () => {
    expect(
      normalizeIssueFilters([
        { field: 'tag', operator: 'isNot', values: ['t1'] },
        { field: 'status', operator: 'is', values: ['a'] },
      ]),
    ).toEqual([
      { field: 'status', operator: 'is', values: ['a'] },
      { field: 'tag', operator: 'isNot', values: ['t1'] },
    ]);
  });

  it('discards junk values and empty filters', () => {
    expect(
      normalizeIssueFilters([
        { field: 'status', operator: 'is', values: ['a', '', 42, null, 'a'] },
        { field: 'tag', operator: 'is', values: [] },
        { field: 'priority', operator: 'is', values: 'not-an-array' },
        null,
        'garbage',
      ]),
    ).toEqual([{ field: 'status', operator: 'is', values: ['a'] }]);
  });

  it('defaults an unrecognised operator to "is"', () => {
    expect(
      normalizeIssueFilters([
        { field: 'status', operator: 'sideways', values: ['a'] },
      ]),
    ).toEqual([{ field: 'status', operator: 'is', values: ['a'] }]);
  });

  it('honours the allowed-field restriction', () => {
    expect(
      normalizeIssueFilters(
        [
          { field: 'status', operator: 'is', values: ['a'] },
          { field: 'sprint', operator: 'is', values: ['s1'] },
        ],
        ['status'],
      ),
    ).toEqual([{ field: 'status', operator: 'is', values: ['a'] }]);
  });
});

describe('encodeIssueQueryParams', () => {
  it('flattens active filters and omits inactive ones', () => {
    const params = encodeIssueQueryParams(
      [
        { field: 'status', operator: 'is', values: ['a'] },
        { field: 'tag', operator: 'isNot', values: ['t1'] },
      ],
      '',
    );

    expect(params).toEqual({ status: 'in:a', tag: 'not:t1' });
  });

  it('adds a trimmed search term', () => {
    expect(encodeIssueQueryParams([], '  login bug  ')).toEqual({
      search: 'login bug',
    });
  });

  it('omits a blank search term', () => {
    expect(encodeIssueQueryParams([], '   ')).toEqual({});
  });
});

describe('withGroupFilter', () => {
  it('adds an "is" filter for the group bucket', () => {
    expect(withGroupFilter([], 'status', 'a')).toEqual([
      { field: 'status', operator: 'is', values: ['a'] },
    ]);
  });

  it('replaces any existing filter on the same field', () => {
    expect(
      withGroupFilter(
        [
          { field: 'status', operator: 'isNot', values: ['x'] },
          { field: 'tag', operator: 'is', values: ['t1'] },
        ],
        'status',
        'a',
      ),
    ).toEqual([
      { field: 'tag', operator: 'is', values: ['t1'] },
      { field: 'status', operator: 'is', values: ['a'] },
    ]);
  });

  it('does not mutate the input', () => {
    const filters: IssueFilter[] = [
      { field: 'status', operator: 'is', values: ['x'] },
    ];
    withGroupFilter(filters, 'status', 'a');

    expect(filters).toEqual([
      { field: 'status', operator: 'is', values: ['x'] },
    ]);
  });
});

describe('filterIssues', () => {
  const todo = makeIssue({ id: 'i1', statusId: 's-todo', assigneeId: 'u1' });
  const doing = makeIssue({ id: 'i2', statusId: 's-doing', assigneeId: null });

  it('returns everything when no filter is active', () => {
    const issues = [todo, doing];

    expect(filterIssues(issues, [])).toBe(issues);
    expect(
      filterIssues(issues, [{ field: 'status', operator: 'is', values: [] }]),
    ).toBe(issues);
  });

  it('matches an "is" filter and inverts it for "isNot"', () => {
    expect(
      filterIssues(
        [todo, doing],
        [{ field: 'status', operator: 'is', values: ['s-todo'] }],
      ),
    ).toEqual([todo]);
    expect(
      filterIssues(
        [todo, doing],
        [{ field: 'status', operator: 'isNot', values: ['s-todo'] }],
      ),
    ).toEqual([doing]);
  });

  it('ANDs multiple filters together', () => {
    expect(
      filterIssues(
        [todo, doing],
        [
          { field: 'status', operator: 'is', values: ['s-todo', 's-doing'] },
          { field: 'assignee', operator: 'is', values: ['u1'] },
        ],
      ),
    ).toEqual([todo]);
  });

  it('maps a null nullable field onto the "none" sentinel', () => {
    const unassigned = makeIssue({ assigneeId: null });
    const noPriority = makeIssue({ priorityLevelId: null });
    const noProject = makeIssue({ projectId: null });
    const noSprint = makeIssue({ sprintId: null });

    expect(
      filterIssues(
        [unassigned],
        [{ field: 'assignee', operator: 'is', values: ['none'] }],
      ),
    ).toEqual([unassigned]);
    expect(
      filterIssues(
        [noPriority],
        [{ field: 'priority', operator: 'is', values: ['none'] }],
      ),
    ).toEqual([noPriority]);
    expect(
      filterIssues(
        [noProject],
        [{ field: 'project', operator: 'is', values: ['none'] }],
      ),
    ).toEqual([noProject]);
    expect(
      filterIssues(
        [noSprint],
        [{ field: 'sprint', operator: 'is', values: ['none'] }],
      ),
    ).toEqual([noSprint]);
  });

  it('matches an issue holding any one of the selected tags', () => {
    const tagged = makeIssue({ tagIds: ['t1', 't2'] });
    const other = makeIssue({ tagIds: ['t3'] });

    expect(
      filterIssues(
        [tagged, other],
        [{ field: 'tag', operator: 'is', values: ['t2', 't9'] }],
      ),
    ).toEqual([tagged]);
  });

  it('filters on date buckets and quarters', () => {
    const dueToday = makeIssue({ dueDate: '2026-07-15T00:00:00.000Z' });
    const dueLater = makeIssue({ dueDate: '2027-01-05T00:00:00.000Z' });
    const startsOverdue = makeIssue({ startDate: '2020-01-01T00:00:00.000Z' });

    expect(
      filterIssues(
        [dueToday, dueLater],
        [{ field: 'dueDate', operator: 'is', values: ['date:today'] }],
      ),
    ).toEqual([dueToday]);
    expect(
      filterIssues(
        [dueToday, dueLater],
        [{ field: 'quarter', operator: 'is', values: ['quarter:2027-Q1'] }],
      ),
    ).toEqual([dueLater]);
    expect(
      filterIssues(
        [startsOverdue, dueToday],
        [{ field: 'startDate', operator: 'is', values: ['date:overdue'] }],
      ),
    ).toEqual([startsOverdue]);
  });

  it('ORs multiple values within one filter', () => {
    expect(
      filterIssues(
        [todo, doing],
        [{ field: 'status', operator: 'is', values: ['s-todo', 's-doing'] }],
      ),
    ).toEqual([todo, doing]);
  });
});
