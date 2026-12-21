import { DateTime } from 'luxon';
import { Issue, Status, StatusType } from '@_shared/types';

export const CLOSED_STATUS_TYPES: ReadonlySet<StatusType> = new Set([
  StatusType.Done,
  StatusType.Cancelled,
  StatusType.Duplicate,
]);

export function isIssueOverdue(
  issue: Pick<Issue, 'dueDate' | 'statusId'>,
  statuses: readonly Status[],
): boolean {
  if (!issue.dueDate) return false;

  const status = statuses.find((candidate) => candidate.id === issue.statusId);
  if (status && CLOSED_STATUS_TYPES.has(status.statusType)) return false;

  return (
    DateTime.fromISO(issue.dueDate).startOf('day') <
    DateTime.now().startOf('day')
  );
}
