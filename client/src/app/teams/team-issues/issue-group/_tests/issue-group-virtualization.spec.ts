import { GroupOption } from '@_shared/utils';
import { makeIssue } from '@testing/fixtures';
import {
  buildVirtualIssueListRows,
  BuildVirtualIssueListRowsOptions,
  getVirtualIssueFeedKeysNearRange,
  IssueListFeedSnapshot,
  resolveVirtualIssueDrop,
  UNGROUPED_FEED_KEY,
  VirtualIssueListRow,
} from '../issue-group-virtualization';

function option(id: string, overrides: Partial<GroupOption> = {}): GroupOption {
  return {
    id,
    label: id,
    defaultStatusId: null,
    defaultPriorityLevelId: null,
    defaultAssigneeId: null,
    defaultProjectId: null,
    defaultSprintId: null,
    ...overrides,
  };
}

function feed(
  issues = [] as ReturnType<typeof makeIssue>[],
  overrides: Partial<IssueListFeedSnapshot> = {},
): IssueListFeedSnapshot {
  return {
    issues,
    isPending: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    ...overrides,
  };
}

function build(
  overrides: Partial<BuildVirtualIssueListRowsOptions> = {},
): VirtualIssueListRow[] {
  return buildVirtualIssueListRows({
    grouping: 'none',
    subGrouping: 'none',
    groups: [],
    feeds: new Map(),
    subSummaries: new Map(),
    collapsed: new Set(),
    ...overrides,
  });
}

const kinds = (rows: VirtualIssueListRow[]) => rows.map((row) => row.kind);

describe('buildVirtualIssueListRows — ungrouped', () => {
  it('renders a loading row before the feed arrives', () => {
    expect(kinds(build())).toEqual(['loading']);
  });

  it('renders an empty row for a settled, empty feed', () => {
    const rows = build({ feeds: new Map([[UNGROUPED_FEED_KEY, feed()]]) });

    expect(kinds(rows)).toEqual(['empty']);
  });

  it('renders one row per issue', () => {
    const issues = [makeIssue({ id: 'i1' }), makeIssue({ id: 'i2' })];
    const rows = build({
      feeds: new Map([[UNGROUPED_FEED_KEY, feed(issues)]]),
    });

    expect(kinds(rows)).toEqual(['issue', 'issue']);
    expect(rows.map((row) => row.key)).toEqual([
      'issue:all:i1',
      'issue:all:i2',
    ]);
  });

  it('appends a load-more row while more pages remain', () => {
    const rows = build({
      feeds: new Map([
        [
          UNGROUPED_FEED_KEY,
          feed([makeIssue()], { hasNextPage: true, isFetchingNextPage: true }),
        ],
      ]),
    });

    expect(kinds(rows)).toEqual(['issue', 'load-more']);
    expect(rows[1]).toMatchObject({ isFetchingNextPage: true });
  });

  it('shows load-more rather than empty when a first page is still coming', () => {
    const rows = build({
      feeds: new Map([[UNGROUPED_FEED_KEY, feed([], { hasNextPage: true })]]),
    });

    expect(kinds(rows)).toEqual(['load-more']);
  });

  it('treats a pending feed holding stale issues as loaded', () => {
    const rows = build({
      feeds: new Map([
        [UNGROUPED_FEED_KEY, feed([makeIssue()], { isPending: true })],
      ]),
    });

    expect(kinds(rows)).toEqual(['issue']);
  });
});

describe('buildVirtualIssueListRows — grouped', () => {
  const groups = [option('g1'), option('g2')];

  it('emits a header per group, with its own feed below', () => {
    const rows = build({
      grouping: 'status',
      groups,
      feeds: new Map([
        ['g1', feed([makeIssue({ id: 'i1' })])],
        ['g2', feed([makeIssue({ id: 'i2' })])],
      ]),
    });

    expect(kinds(rows)).toEqual(['group', 'issue', 'group', 'issue']);
    expect(rows[0].key).toBe('group:status:g1');
  });

  it('renders nothing but the header for a collapsed group', () => {
    const rows = build({
      grouping: 'status',
      groups: [option('g1')],
      feeds: new Map([['g1', feed([makeIssue()], { hasNextPage: true })]]),
      collapsed: new Set(['status:g1']),
    });

    // Critically there is no load-more row, so a collapsed group never paginates.
    expect(kinds(rows)).toEqual(['group']);
  });

  it('shows a loading row for a group whose feed has not arrived', () => {
    const rows = build({ grouping: 'status', groups: [option('g1')] });

    expect(kinds(rows)).toEqual(['group', 'loading']);
  });

  it('omits the empty row inside a group', () => {
    // A group header already communicates the group exists; an extra "empty"
    // row under every one would be noise.
    const rows = build({
      grouping: 'status',
      groups: [option('g1')],
      feeds: new Map([['g1', feed()]]),
    });

    expect(kinds(rows)).toEqual(['group']);
  });

  it('carries the field update a drop into the group should apply', () => {
    const rows = build({
      grouping: 'status',
      groups: [option('g1', { defaultStatusId: 's-1' })],
      feeds: new Map([['g1', feed()]]),
    });

    expect(rows[0].bucket.fieldUpdates).toEqual({ statusId: 's-1' });
    expect(rows[0].bucket.feedKey).toBe('g1');
  });

  it('produces no rows at all when there are no groups', () => {
    expect(build({ grouping: 'status', groups: [] })).toEqual([]);
  });
});

describe('buildVirtualIssueListRows — sub-grouped', () => {
  const groups = [option('g1', { defaultStatusId: 's-1' })];
  const subSummaries = new Map([
    [
      'g1',
      {
        options: [option('sub1', { defaultAssigneeId: 'u-1' }), option('sub2')],
        isPending: false,
      },
    ],
  ]);

  it('nests one independently paginated feed per sub-group', () => {
    const rows = build({
      grouping: 'status',
      subGrouping: 'assignee',
      groups,
      subSummaries,
      feeds: new Map([
        ['g1/sub1', feed([makeIssue({ id: 'i1' })])],
        ['g1/sub2', feed([makeIssue({ id: 'i2' })])],
      ]),
    });

    expect(kinds(rows)).toEqual([
      'group',
      'subgroup',
      'issue',
      'subgroup',
      'issue',
    ]);
  });

  it('merges the primary and sub field updates', () => {
    const rows = build({
      grouping: 'status',
      subGrouping: 'assignee',
      groups,
      subSummaries,
      feeds: new Map([['g1/sub1', feed()]]),
    });
    const subgroup = rows.find((row) => row.kind === 'subgroup')!;

    expect(subgroup.bucket.fieldUpdates).toEqual({
      statusId: 's-1',
      assigneeId: 'u-1',
    });
    expect(subgroup.bucket.feedKey).toBe('g1/sub1');
  });

  it('waits on the sub-group summary before rendering any feed', () => {
    const rows = build({
      grouping: 'status',
      subGrouping: 'assignee',
      groups,
      subSummaries: new Map([['g1', { options: [], isPending: true }]]),
    });

    expect(kinds(rows)).toEqual(['group', 'loading']);
  });

  it('treats a missing summary as still loading', () => {
    const rows = build({
      grouping: 'status',
      subGrouping: 'assignee',
      groups,
      subSummaries: new Map(),
    });

    expect(kinds(rows)).toEqual(['group', 'loading']);
  });

  it('renders only the header for a collapsed sub-group', () => {
    const rows = build({
      grouping: 'status',
      subGrouping: 'assignee',
      groups,
      subSummaries,
      feeds: new Map([
        ['g1/sub1', feed([makeIssue()], { hasNextPage: true })],
        ['g1/sub2', feed()],
      ]),
      collapsed: new Set(['status:g1/assignee:sub1']),
    });

    expect(kinds(rows)).toEqual(['group', 'subgroup', 'subgroup']);
  });

  it('skips the whole sub-tree when the primary group is collapsed', () => {
    const rows = build({
      grouping: 'status',
      subGrouping: 'assignee',
      groups,
      subSummaries,
      collapsed: new Set(['status:g1']),
    });

    expect(kinds(rows)).toEqual(['group']);
  });

  it('ignores a sub-grouping equal to the grouping', () => {
    const rows = build({
      grouping: 'status',
      subGrouping: 'status',
      groups,
      feeds: new Map([['g1', feed([makeIssue()])]]),
    });

    expect(kinds(rows)).toEqual(['group', 'issue']);
  });
});

describe('resolveVirtualIssueDrop', () => {
  const first = makeIssue({ id: 'i1', order: 'a' });
  const second = makeIssue({ id: 'i2', order: 'm' });
  const third = makeIssue({ id: 'i3', order: 'z' });

  const rows = build({
    feeds: new Map([
      [UNGROUPED_FEED_KEY, feed([first, second, third], { hasNextPage: true })],
    ]),
  });
  const [rowOne, , rowThree, loadMore] = rows;

  it('ignores a drop that did not move', () => {
    expect(resolveVirtualIssueDrop(rows, 0, 0, rowOne)).toBeNull();
  });

  it('ignores a drag of anything that is not an issue', () => {
    expect(resolveVirtualIssueDrop(rows, 0, 2, loadMore)).toBeNull();
  });

  it('brackets the drop between its new neighbours when moving down', () => {
    const resolution = resolveVirtualIssueDrop(rows, 0, 2, rowOne)!;

    expect(resolution.sameBucket).toBe(true);
    expect(resolution.orderBefore).toBe('z');
    expect(resolution.orderAfter).toBeNull();
  });

  it('brackets the drop between its new neighbours when moving up', () => {
    const resolution = resolveVirtualIssueDrop(rows, 2, 0, rowThree)!;

    expect(resolution.orderBefore).toBeNull();
    expect(resolution.orderAfter).toBe('a');
  });

  it('appends to the end when dropped onto the load-more row', () => {
    const resolution = resolveVirtualIssueDrop(rows, 0, 3, rowOne)!;

    expect(resolution.orderBefore).toBe('z');
    expect(resolution.orderAfter).toBeNull();
  });

  it('reports a cross-bucket move and the field update it implies', () => {
    const grouped = build({
      grouping: 'status',
      groups: [
        option('g1', { defaultStatusId: 's-1' }),
        option('g2', { defaultStatusId: 's-2' }),
      ],
      feeds: new Map([
        ['g1', feed([first])],
        ['g2', feed([second])],
      ]),
    });
    const dragged = grouped[1];

    const resolution = resolveVirtualIssueDrop(grouped, 1, 3, dragged)!;

    expect(resolution.sameBucket).toBe(false);
    expect(resolution.fieldUpdates).toEqual({ statusId: 's-2' });
  });

  it('returns null when the dragged row is no longer rendered', () => {
    const stale = { ...rowOne, key: 'issue:all:gone' } as VirtualIssueListRow;

    expect(resolveVirtualIssueDrop(rows, 0, 2, stale)).toBeNull();
  });

  it('clamps an index past the end of the list', () => {
    expect(resolveVirtualIssueDrop(rows, 0, 99, rowOne)).not.toBeNull();
  });
});

describe('getVirtualIssueFeedKeysNearRange', () => {
  const rows = build({
    grouping: 'status',
    groups: [option('g1'), option('g2')],
    feeds: new Map([
      ['g1', feed([makeIssue()], { hasNextPage: true })],
      ['g2', feed([makeIssue()], { hasNextPage: true })],
    ]),
  });

  it('reports the feeds whose load-more row is inside the window', () => {
    expect(
      getVirtualIssueFeedKeysNearRange(rows, { start: 0, end: 3 }, 0),
    ).toEqual(['g1']);
  });

  it('extends the window by the buffer to prefetch ahead', () => {
    expect(
      getVirtualIssueFeedKeysNearRange(rows, { start: 0, end: 3 }, 5),
    ).toEqual(['g1', 'g2']);
  });

  it('reports nothing when no load-more row is in range', () => {
    expect(
      getVirtualIssueFeedKeysNearRange(rows, { start: 0, end: 1 }, 0),
    ).toEqual([]);
  });

  it('does not run past the end of the row list', () => {
    expect(
      getVirtualIssueFeedKeysNearRange(rows, { start: 0, end: 999 }, 999),
    ).toEqual(['g1', 'g2']);
  });

  it('de-duplicates feed keys', () => {
    const duplicated = [...rows, ...rows];

    expect(
      getVirtualIssueFeedKeysNearRange(duplicated, { start: 0, end: 99 }, 0),
    ).toEqual(['g1', 'g2']);
  });
});
