import { Issue, UpdateIssueRequest } from '@_shared/types';
import { GroupOption, groupingFieldUpdates } from '@_shared/utils';
import { IssueGroupingOptionValue } from '../team-issues-view-settings/issue-view-settings';

export const UNGROUPED_FEED_KEY = 'all';

export const MAX_LOADING_ROWS = 10;

export type IssueListFeedSnapshot = {
  issues: Issue[];
  isPending: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
};

export type IssueListSubSummary = {
  options: GroupOption[];
  isPending: boolean;
};

export type IssueListBucket = {
  key: string;
  feedKey: string;
  group: GroupOption | null;
  subGroup: GroupOption | null;
  issues: Issue[];
  fieldUpdates: Partial<UpdateIssueRequest>;
};

type VirtualIssueListRowBase = {
  key: string;
  bucket: IssueListBucket;
};

export type VirtualIssueListRow =
  | (VirtualIssueListRowBase & { kind: 'group' })
  | (VirtualIssueListRowBase & { kind: 'subgroup' })
  | (VirtualIssueListRowBase & { kind: 'issue'; issue: Issue })
  | (VirtualIssueListRowBase & { kind: 'loading' })
  | (VirtualIssueListRowBase & { kind: 'empty' })
  | (VirtualIssueListRowBase & {
      kind: 'load-more';
      isFetchingNextPage: boolean;
    });

export type BuildVirtualIssueListRowsOptions = {
  grouping: IssueGroupingOptionValue;
  subGrouping: IssueGroupingOptionValue;
  groups: GroupOption[];
  feeds: ReadonlyMap<string, IssueListFeedSnapshot>;
  subSummaries: ReadonlyMap<string, IssueListSubSummary>;
  collapsed: ReadonlySet<string>;
};

export type VirtualIssueDropResolution = {
  sameBucket: boolean;
  fieldUpdates: Partial<UpdateIssueRequest>;
  orderBefore: string | null;
  orderAfter: string | null;
};

export function buildVirtualIssueListRows({
  grouping,
  subGrouping,
  groups,
  feeds,
  subSummaries,
  collapsed,
}: BuildVirtualIssueListRowsOptions): VirtualIssueListRow[] {
  if (grouping === 'none') {
    const feed = feeds.get(UNGROUPED_FEED_KEY);
    const bucket = createBucket(
      UNGROUPED_FEED_KEY,
      UNGROUPED_FEED_KEY,
      null,
      null,
      feed?.issues ?? [],
      {},
    );

    return appendBucketRows([], bucket, feed);
  }

  const rows: VirtualIssueListRow[] = [];
  const hasSubGrouping = subGrouping !== 'none' && subGrouping !== grouping;

  for (const group of groups) {
    const primaryKey = `${grouping}:${group.id}`;

    if (hasSubGrouping) {
      const headerBucket = createBucket(
        primaryKey,
        group.id,
        group,
        null,
        [],
        groupingFieldUpdates(grouping, group),
      );
      rows.push({
        kind: 'group',
        key: `group:${primaryKey}`,
        bucket: headerBucket,
      });

      if (collapsed.has(primaryKey)) continue;

      const subSummary = subSummaries.get(group.id);
      if (!subSummary || subSummary.isPending) {
        appendLoadingRows(rows, headerBucket);
        continue;
      }

      for (const subOption of subSummary.options) {
        const subKey = `${primaryKey}/${subGrouping}:${subOption.id}`;
        const feedKey = `${group.id}/${subOption.id}`;
        const feed = feeds.get(feedKey);
        const subBucket = createBucket(subKey, feedKey, group, subOption, feed?.issues ?? [], {
          ...headerBucket.fieldUpdates,
          ...groupingFieldUpdates(subGrouping, subOption),
        });

        rows.push({
          kind: 'subgroup',
          key: `subgroup:${subKey}`,
          bucket: subBucket,
        });

        if (!collapsed.has(subKey)) {
          appendBucketRows(rows, subBucket, feed, false);
        }
      }

      continue;
    }

    const feed = feeds.get(group.id);
    const primaryBucket = createBucket(
      primaryKey,
      group.id,
      group,
      null,
      feed?.issues ?? [],
      groupingFieldUpdates(grouping, group),
    );

    rows.push({
      kind: 'group',
      key: `group:${primaryKey}`,
      bucket: primaryBucket,
    });

    if (collapsed.has(primaryKey)) continue;

    if (!feed) {
      appendLoadingRows(rows, primaryBucket);
      continue;
    }

    appendBucketRows(rows, primaryBucket, feed, false);
  }

  return rows;
}

export function resolveVirtualIssueDrop(
  renderedRows: VirtualIssueListRow[],
  previousIndex: number,
  currentIndex: number,
  draggedRow: VirtualIssueListRow,
): VirtualIssueDropResolution | null {
  if (draggedRow.kind !== 'issue' || previousIndex === currentIndex)
    return null;

  const sourceIndex = renderedRows.findIndex(
    (row) => row.key === draggedRow.key,
  );
  if (sourceIndex === -1) return null;

  const direction = currentIndex > sourceIndex ? 1 : -1;
  const targetIndex = Math.max(
    0,
    Math.min(currentIndex, renderedRows.length - 1),
  );
  let targetRow = renderedRows[targetIndex];

  if (targetRow?.key === draggedRow.key) {
    targetRow = renderedRows[targetIndex + direction];
  }
  if (!targetRow) return null;

  const destination = targetRow.bucket;
  const destinationIssues = destination.issues.filter(
    (issue) => issue.id !== draggedRow.issue.id,
  );
  let insertionIndex: number;

  if (targetRow.kind === 'issue') {
    const targetIssueIndex = destinationIssues.findIndex(
      (issue) => issue.id === targetRow.issue.id,
    );
    if (targetIssueIndex === -1) return null;

    insertionIndex = targetIssueIndex + (direction > 0 ? 1 : 0);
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

export function getVirtualIssueFeedKeysNearRange(
  rows: VirtualIssueListRow[],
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

function createBucket(
  key: string,
  feedKey: string,
  group: GroupOption | null,
  subGroup: GroupOption | null,
  issues: Issue[],
  fieldUpdates: Partial<UpdateIssueRequest>,
): IssueListBucket {
  return {
    key,
    feedKey,
    group,
    subGroup,
    issues,
    fieldUpdates,
  };
}

function appendBucketRows(
  rows: VirtualIssueListRow[],
  bucket: IssueListBucket,
  feed: IssueListFeedSnapshot | undefined,
  includeEmpty = true,
): VirtualIssueListRow[] {
  appendIssueRows(rows, bucket);
  appendFeedStateRow(rows, bucket, feed, includeEmpty);
  return rows;
}

function appendIssueRows(rows: VirtualIssueListRow[], bucket: IssueListBucket) {
  for (const issue of bucket.issues) {
    rows.push({
      kind: 'issue',
      key: `issue:${bucket.key}:${issue.id}`,
      bucket,
      issue,
    });
  }
}

/**
 * A feed that has not arrived stands in for the issues it will bring. Each
 * skeleton is a row of its own, because the list is virtual and every row has
 * the same height: one tall placeholder would lie on top of the next group.
 * The group's count, when it has one, says how many rows will turn up.
 */
function appendLoadingRows(
  rows: VirtualIssueListRow[],
  bucket: IssueListBucket,
) {
  const count = bucket.subGroup?.count ?? bucket.group?.count;
  const total =
    count === undefined ? MAX_LOADING_ROWS : Math.min(count, MAX_LOADING_ROWS);

  for (let index = 0; index < total; index += 1) {
    rows.push({
      kind: 'loading',
      key: `loading:${bucket.key}:${index}`,
      bucket,
    });
  }
}

function appendFeedStateRow(
  rows: VirtualIssueListRow[],
  bucket: IssueListBucket,
  feed: IssueListFeedSnapshot | undefined,
  includeEmpty: boolean,
) {
  if (!feed || (feed.isPending && feed.issues.length === 0)) {
    appendLoadingRows(rows, bucket);
  } else if (includeEmpty && feed.issues.length === 0 && !feed.hasNextPage) {
    rows.push({
      kind: 'empty',
      key: `empty:${bucket.key}`,
      bucket,
    });
  }

  if (feed?.hasNextPage) {
    rows.push({
      kind: 'load-more',
      key: `load-more:${bucket.key}`,
      bucket,
      isFetchingNextPage: feed.isFetchingNextPage,
    });
  }
}
