import { Issue, UpdateIssueRequest } from '@_shared/types';
import { GroupOption, groupingFieldUpdates } from '@_shared/utils';
import { IssueGroupingOptionValue } from '../team-issues-view-settings/issue-view-settings';

export type BoardLaneFeedSnapshot = {
  issues: Issue[];
  isPending: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
};

// Per-lane sub-group options (with server counts) + loading state, from a
// scoped `velIssueGroupSummary` (groupBy = sub field).
export type BoardSubSummary = {
  options: GroupOption[];
  isPending: boolean;
};

export type BoardIssueBucket = {
  key: string;
  feedKey: string;
  lane: GroupOption;
  subGroup: GroupOption | null;
  issues: Issue[];
  fieldUpdates: Partial<UpdateIssueRequest>;
};

type BoardVirtualRowBase = {
  key: string;
  bucket: BoardIssueBucket;
};

export type BoardVirtualRow =
  | (BoardVirtualRowBase & { kind: 'subgroup' })
  | (BoardVirtualRowBase & { kind: 'issue'; issue: Issue })
  | (BoardVirtualRowBase & { kind: 'loading' })
  | (BoardVirtualRowBase & { kind: 'empty' })
  | (BoardVirtualRowBase & {
      kind: 'load-more';
      isFetchingNextPage: boolean;
    });

export type BoardIssueDropResolution = {
  sameBucket: boolean;
  fieldUpdates: Partial<UpdateIssueRequest>;
  orderBefore: string | null;
  orderAfter: string | null;
};

export function boardSubGroupKey(
  grouping: IssueGroupingOptionValue,
  laneId: string,
  subGrouping: IssueGroupingOptionValue,
  subGroupId: string,
) {
  return `${grouping}:${laneId}/${subGrouping}:${subGroupId}`;
}

/**
 * Rows for one lane's viewport. Without sub-grouping the lane is a single
 * paginated feed (`mainFeed`). With sub-grouping each sub-group is its own feed
 * (`subFeeds`, keyed by sub-group id) whose header count comes from the lane's
 * `subSummary` — so counts are DB totals and a collapsed sub-group paginates
 * nothing.
 */
export function buildBoardVirtualRows(
  lane: GroupOption,
  grouping: IssueGroupingOptionValue,
  subGrouping: IssueGroupingOptionValue,
  collapsed: ReadonlySet<string>,
  mainFeed: BoardLaneFeedSnapshot | undefined,
  subSummary: BoardSubSummary | undefined,
  subFeeds: ReadonlyMap<string, BoardLaneFeedSnapshot>,
): BoardVirtualRow[] {
  const laneKey = `${grouping}:${lane.id}`;
  const hasSubGrouping = subGrouping !== 'none' && subGrouping !== grouping;

  if (hasSubGrouping) {
    const rows: BoardVirtualRow[] = [];

    if (!subSummary || subSummary.isPending) {
      const bucket = createBucket(
        laneKey,
        lane.id,
        lane,
        null,
        [],
        groupingFieldUpdates(grouping, lane),
      );
      rows.push({ kind: 'loading', key: `loading:${laneKey}`, bucket });
      return rows;
    }

    for (const option of subSummary.options) {
      const key = boardSubGroupKey(grouping, lane.id, subGrouping, option.id);
      const feedKey = `${lane.id}/${option.id}`;
      const feed = subFeeds.get(option.id);
      const bucket = createBucket(key, feedKey, lane, option, feed?.issues ?? [], {
        ...groupingFieldUpdates(grouping, lane),
        ...groupingFieldUpdates(subGrouping, option),
      });

      rows.push({ kind: 'subgroup', key: `subgroup:${key}`, bucket });

      // A collapsed sub-group renders only its header — no feed exists for it,
      // so nothing paginates.
      if (!collapsed.has(key)) {
        appendIssueRows(rows, bucket);
        appendFeedStateRow(rows, bucket, feed);
      }
    }

    return rows;
  }

  const primaryBucket = createBucket(
    laneKey,
    lane.id,
    lane,
    null,
    mainFeed?.issues ?? [],
    groupingFieldUpdates(grouping, lane),
  );

  if (!mainFeed || (mainFeed.isPending && mainFeed.issues.length === 0)) {
    return [
      { kind: 'loading', key: `loading:${laneKey}`, bucket: primaryBucket },
    ];
  }

  const rows: BoardVirtualRow[] = [];
  appendIssueRows(rows, primaryBucket);

  if (mainFeed.issues.length === 0 && !mainFeed.hasNextPage) {
    rows.push({
      kind: 'empty',
      key: `empty:${laneKey}`,
      bucket: primaryBucket,
    });
  }

  if (mainFeed.hasNextPage) {
    rows.push({
      kind: 'load-more',
      key: `load-more:${laneKey}`,
      bucket: primaryBucket,
      isFetchingNextPage: mainFeed.isFetchingNextPage,
    });
  }

  return rows;
}

export function getBoardFeedKeysNearRange(
  rows: BoardVirtualRow[],
  range: { start: number; end: number },
  buffer: number,
): string[] {
  const end = Math.min(rows.length, range.end + buffer);
  const feedKeys = new Set<string>();

  for (const row of rows.slice(range.start, end)) {
    if (row.kind === 'load-more') feedKeys.add(row.bucket.feedKey);
  }

  return [...feedKeys];
}

export function resolveBoardIssueDrop(
  renderedRows: BoardVirtualRow[],
  previousIndex: number,
  currentIndex: number,
  draggedRow: BoardVirtualRow,
  sameContainer: boolean,
): BoardIssueDropResolution | null {
  if (draggedRow.kind !== 'issue' || renderedRows.length === 0) return null;

  if (sameContainer && previousIndex === currentIndex) return null;

  const direction = sameContainer && currentIndex < previousIndex ? -1 : 1;
  const targetIndex = Math.max(
    0,
    Math.min(currentIndex, renderedRows.length - 1),
  );
  const targetRow = renderedRows[targetIndex];
  const destination = destinationForRow(renderedRows, targetIndex, targetRow);
  if (!destination) return null;

  const destinationIssues = destination.issues.filter(
    (issue) => issue.id !== draggedRow.issue.id,
  );
  let insertionIndex: number;

  if (targetRow.kind === 'issue' && targetRow.bucket.key === destination.key) {
    const targetIssueIndex = destinationIssues.findIndex(
      (issue) => issue.id === targetRow.issue.id,
    );
    if (targetIssueIndex === -1) return null;

    insertionIndex =
      targetIssueIndex + (sameContainer && direction > 0 ? 1 : 0);
  } else if (targetRow.kind === 'load-more') {
    insertionIndex = destinationIssues.length;
  } else {
    insertionIndex = 0;
  }

  return {
    sameBucket: draggedRow.bucket.key === destination.key,
    fieldUpdates: destination.fieldUpdates,
    orderBefore: destinationIssues[insertionIndex - 1]?.order ?? null,
    orderAfter: destinationIssues[insertionIndex]?.order ?? null,
  };
}

function createBucket(
  key: string,
  feedKey: string,
  lane: GroupOption,
  subGroup: GroupOption | null,
  issues: Issue[],
  fieldUpdates: Partial<UpdateIssueRequest>,
): BoardIssueBucket {
  return { key, feedKey, lane, subGroup, issues, fieldUpdates };
}

function appendIssueRows(rows: BoardVirtualRow[], bucket: BoardIssueBucket) {
  for (const issue of bucket.issues) {
    rows.push({
      kind: 'issue',
      key: `issue:${bucket.key}:${issue.id}`,
      bucket,
      issue,
    });
  }
}

function appendFeedStateRow(
  rows: BoardVirtualRow[],
  bucket: BoardIssueBucket,
  feed: BoardLaneFeedSnapshot | undefined,
) {
  if (!feed || (feed.isPending && feed.issues.length === 0)) {
    rows.push({ kind: 'loading', key: `loading:${bucket.key}`, bucket });
    return;
  }

  if (feed.hasNextPage) {
    rows.push({
      kind: 'load-more',
      key: `load-more:${bucket.key}`,
      bucket,
      isFetchingNextPage: feed.isFetchingNextPage,
    });
  }
}

function destinationForRow(
  rows: BoardVirtualRow[],
  targetIndex: number,
  targetRow: BoardVirtualRow,
): BoardIssueBucket | null {
  if (targetRow.kind !== 'load-more') return targetRow.bucket;

  for (let index = targetIndex - 1; index >= 0; index -= 1) {
    const row = rows[index];
    if (row.kind === 'issue' || row.kind === 'subgroup') return row.bucket;
  }

  return targetRow.bucket;
}
