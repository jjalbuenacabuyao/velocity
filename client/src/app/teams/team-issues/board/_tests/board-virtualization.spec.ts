import { GroupOption } from '@_shared/utils';
import { makeIssue } from '@testing/fixtures';
import {
  BoardLaneFeedSnapshot,
  BoardVirtualRow,
  boardSubGroupKey,
  buildBoardVirtualRows,
  getBoardFeedKeysNearRange,
  resolveBoardIssueDrop,
} from '../board-virtualization';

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
  overrides: Partial<BoardLaneFeedSnapshot> = {},
): BoardLaneFeedSnapshot {
  return {
    issues,
    isPending: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    ...overrides,
  };
}

const lane = option('lane1', { defaultStatusId: 's-1' });
const kinds = (rows: BoardVirtualRow[]) => rows.map((row) => row.kind);

describe('boardSubGroupKey', () => {
  it('namespaces the lane and sub-group by their groupings', () => {
    expect(boardSubGroupKey('status', 'lane1', 'assignee', 'u1')).toBe(
      'status:lane1/assignee:u1',
    );
  });

  it('distinguishes identical ids under different groupings', () => {
    expect(boardSubGroupKey('status', 'x', 'assignee', 'x')).not.toBe(
      boardSubGroupKey('assignee', 'x', 'status', 'x'),
    );
  });
});

describe('buildBoardVirtualRows — no sub-grouping', () => {
  const build = (
    mainFeed: BoardLaneFeedSnapshot | undefined,
    collapsed = new Set<string>(),
  ) =>
    buildBoardVirtualRows(
      lane,
      'status',
      'none',
      collapsed,
      mainFeed,
      undefined,
      new Map(),
    );

  it('shows a loading row before the feed arrives', () => {
    expect(kinds(build(undefined))).toEqual(['loading']);
  });

  it('shows a loading row for a pending, empty feed', () => {
    expect(kinds(build(feed([], { isPending: true })))).toEqual(['loading']);
  });

  it('shows an empty row for a settled, empty lane', () => {
    expect(kinds(build(feed()))).toEqual(['empty']);
  });

  it('shows load-more instead of empty when more pages remain', () => {
    expect(kinds(build(feed([], { hasNextPage: true })))).toEqual([
      'load-more',
    ]);
  });

  it('renders one row per issue and carries the lane field update', () => {
    const rows = build(feed([makeIssue({ id: 'i1' })]));

    expect(kinds(rows)).toEqual(['issue']);
    expect(rows[0].key).toBe('issue:status:lane1:i1');
    expect(rows[0].bucket.fieldUpdates).toEqual({ statusId: 's-1' });
    expect(rows[0].bucket.feedKey).toBe('lane1');
  });

  it('surfaces the fetching flag on the load-more row', () => {
    const rows = build(
      feed([makeIssue()], { hasNextPage: true, isFetchingNextPage: true }),
    );

    expect(rows[1]).toMatchObject({
      kind: 'load-more',
      isFetchingNextPage: true,
    });
  });

  it('ignores collapse state when there is no sub-grouping', () => {
    // Lane collapse is handled by the board component, not by this row builder.
    expect(
      kinds(build(feed([makeIssue()]), new Set(['status:lane1']))),
    ).toEqual(['issue']);
  });
});

describe('buildBoardVirtualRows — sub-grouped', () => {
  const subSummary = {
    options: [option('sub1', { defaultAssigneeId: 'u-1' }), option('sub2')],
    isPending: false,
  };

  const buildWithSummary = (
    summary: typeof subSummary | undefined,
    subFeeds: Map<string, BoardLaneFeedSnapshot> = new Map(),
    collapsed = new Set<string>(),
  ) =>
    buildBoardVirtualRows(
      lane,
      'status',
      'assignee',
      collapsed,
      undefined,
      summary,
      subFeeds,
    );

  const build = (
    subFeeds: Map<string, BoardLaneFeedSnapshot>,
    collapsed = new Set<string>(),
  ) => buildWithSummary(subSummary, subFeeds, collapsed);

  it('waits on the summary before rendering any sub-group', () => {
    expect(kinds(buildWithSummary(undefined))).toEqual(['loading']);
    expect(kinds(buildWithSummary({ options: [], isPending: true }))).toEqual([
      'loading',
    ]);
  });

  it('renders a header plus feed for each sub-group', () => {
    const rows = build(
      new Map([
        ['sub1', feed([makeIssue({ id: 'i1' })])],
        ['sub2', feed([makeIssue({ id: 'i2' })])],
      ]),
    );

    expect(kinds(rows)).toEqual(['subgroup', 'issue', 'subgroup', 'issue']);
  });

  it('merges the lane and sub-group field updates', () => {
    const rows = build(new Map([['sub1', feed()]]));

    expect(rows[0].bucket.fieldUpdates).toEqual({
      statusId: 's-1',
      assigneeId: 'u-1',
    });
    expect(rows[0].bucket.feedKey).toBe('lane1/sub1');
  });

  it('renders only the header for a collapsed sub-group', () => {
    const rows = build(
      new Map([['sub1', feed([makeIssue()], { hasNextPage: true })]]),
      new Set([boardSubGroupKey('status', 'lane1', 'assignee', 'sub1')]),
    );

    // No load-more row, so a collapsed sub-group never paginates.
    expect(kinds(rows)).toEqual(['subgroup', 'subgroup', 'loading']);
  });

  it('never emits an empty row inside a sub-group', () => {
    const rows = build(
      new Map([
        ['sub1', feed()],
        ['sub2', feed()],
      ]),
    );

    expect(kinds(rows)).toEqual(['subgroup', 'subgroup']);
  });

  it('falls back to the lane feed when sub-grouping matches the grouping', () => {
    const rows = buildBoardVirtualRows(
      lane,
      'status',
      'status',
      new Set(),
      feed([makeIssue()]),
      subSummary,
      new Map(),
    );

    expect(kinds(rows)).toEqual(['issue']);
  });
});

describe('resolveBoardIssueDrop', () => {
  const first = makeIssue({ id: 'i1', order: 'a' });
  const second = makeIssue({ id: 'i2', order: 'm' });
  const third = makeIssue({ id: 'i3', order: 'z' });

  const rows = buildBoardVirtualRows(
    lane,
    'status',
    'none',
    new Set(),
    feed([first, second, third], { hasNextPage: true }),
    undefined,
    new Map(),
  );
  const [rowOne, , rowThree, loadMore] = rows;

  it('ignores a non-issue drag and an in-place drop', () => {
    expect(resolveBoardIssueDrop(rows, 0, 1, loadMore, true)).toBeNull();
    expect(resolveBoardIssueDrop(rows, 1, 1, rowOne, true)).toBeNull();
    expect(resolveBoardIssueDrop([], 0, 1, rowOne, true)).toBeNull();
  });

  it('inserts after the target when moving down its own lane', () => {
    const resolution = resolveBoardIssueDrop(rows, 0, 2, rowOne, true)!;

    expect(resolution.sameBucket).toBe(true);
    expect(resolution.orderBefore).toBe('z');
    expect(resolution.orderAfter).toBeNull();
  });

  it('inserts before the target when moving up its own lane', () => {
    const resolution = resolveBoardIssueDrop(rows, 2, 0, rowThree, true)!;

    expect(resolution.orderBefore).toBeNull();
    expect(resolution.orderAfter).toBe('a');
  });

  it('inserts before the target when arriving from another lane', () => {
    // Cross-lane drops always land above the row they were dropped on, so the
    // dragged card ends up where the placeholder was.
    const otherLane = option('lane2', { defaultStatusId: 's-2' });
    const otherRows = buildBoardVirtualRows(
      otherLane,
      'status',
      'none',
      new Set(),
      feed([first, second]),
      undefined,
      new Map(),
    );
    const dragged = rows[2];

    const resolution = resolveBoardIssueDrop(otherRows, 0, 1, dragged, false)!;

    expect(resolution.sameBucket).toBe(false);
    expect(resolution.fieldUpdates).toEqual({ statusId: 's-2' });
    expect(resolution.orderBefore).toBe('a');
    expect(resolution.orderAfter).toBe('m');
  });

  it('appends when dropped onto the load-more row', () => {
    const resolution = resolveBoardIssueDrop(rows, 0, 3, rowOne, true)!;

    expect(resolution.orderBefore).toBe('z');
    expect(resolution.orderAfter).toBeNull();
  });

  it('attributes a load-more drop to the bucket above it', () => {
    const subRows = buildBoardVirtualRows(
      lane,
      'status',
      'assignee',
      new Set(),
      undefined,
      {
        options: [option('sub1', { defaultAssigneeId: 'u-1' })],
        isPending: false,
      },
      new Map([['sub1', feed([first], { hasNextPage: true })]]),
    );
    const dragged = subRows[1];

    const resolution = resolveBoardIssueDrop(subRows, 1, 2, dragged, true)!;

    expect(resolution.fieldUpdates).toEqual({
      statusId: 's-1',
      assigneeId: 'u-1',
    });
  });

  it('clamps an index past the end of the lane', () => {
    expect(resolveBoardIssueDrop(rows, 0, 99, rowOne, true)).not.toBeNull();
  });
});

describe('getBoardFeedKeysNearRange', () => {
  const subRows = buildBoardVirtualRows(
    lane,
    'status',
    'assignee',
    new Set(),
    undefined,
    {
      options: [option('sub1'), option('sub2')],
      isPending: false,
    },
    new Map([
      ['sub1', feed([makeIssue()], { hasNextPage: true })],
      ['sub2', feed([makeIssue()], { hasNextPage: true })],
    ]),
  );

  it('reports only feeds whose load-more row is in the window', () => {
    expect(getBoardFeedKeysNearRange(subRows, { start: 0, end: 3 }, 0)).toEqual(
      ['lane1/sub1'],
    );
  });

  it('extends the window by the buffer', () => {
    expect(getBoardFeedKeysNearRange(subRows, { start: 0, end: 3 }, 5)).toEqual(
      ['lane1/sub1', 'lane1/sub2'],
    );
  });

  it('reports nothing when no load-more row is in range', () => {
    expect(getBoardFeedKeysNearRange(subRows, { start: 0, end: 1 }, 0)).toEqual(
      [],
    );
  });

  it('de-duplicates feed keys', () => {
    expect(
      getBoardFeedKeysNearRange(
        [...subRows, ...subRows],
        { start: 0, end: 99 },
        0,
      ),
    ).toEqual(['lane1/sub1', 'lane1/sub2']);
  });
});
