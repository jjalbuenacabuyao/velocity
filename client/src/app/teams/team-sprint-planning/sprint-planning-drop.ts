import { generateLexicographicalOrder } from '@_shared/utils';
import {
  IssueListBucket,
  VirtualIssueListRow,
} from '../team-issues/issue-group/issue-group-virtualization';

export type PlanningDrop = {
  bucket: IssueListBucket;
  // An order for each dropped issue that ranks it where it was dropped. There
  // are none when nothing is there to rank it against.
  orders?: string[];
};

// Reads where in a list the dragged row was let go. `rows` are the rendered
// ones, which is what the index counts, and `droppedIds` the issues dropped with
// it, which don't mark a place themselves.
export function readPlanningDrop(
  rows: VirtualIssueListRow[],
  draggedKey: string,
  index: number,
  droppedIds: string[],
): PlanningDrop | null {
  const dropped = new Set(droppedIds);
  const others = rows.filter((row) => row.key !== draggedKey);
  const above = others
    .slice(0, index)
    .reverse()
    .find((row) => row.kind !== 'issue' || !dropped.has(row.issue.id));
  const bucket = (above ?? others[index] ?? rows[0])?.bucket;
  if (!bucket) return null;

  const issues = bucket.issues.filter((issue) => !dropped.has(issue.id));
  let place = 0;
  if (above?.kind === 'issue') {
    place = issues.findIndex((issue) => issue.id === above.issue.id) + 1;
  } else if (above?.kind === 'load-more') {
    place = issues.length;
  }

  if (issues.length === 0) return { bucket };

  let previous = issues[place - 1]?.order ?? null;
  const next = issues[place]?.order ?? null;
  const orders = droppedIds.map(() => {
    previous = generateLexicographicalOrder(previous, next);
    return previous;
  });

  return { bucket, orders };
}
