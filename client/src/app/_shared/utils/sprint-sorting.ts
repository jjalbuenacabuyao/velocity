import { DateTime } from 'luxon';
import { Sprint, SprintStatus, SprintStatusType } from '@_shared/types';

/** By start date, undated ones last, and then by when they were made. */
export function sortSprints<T extends Sprint>(sprints: T[]): T[] {
  return [...sprints].sort((a, b) => {
    if (a.startDate !== null && b.startDate !== null) {
      const diff =
        DateTime.fromISO(a.startDate).toMillis() -
        DateTime.fromISO(b.startDate).toMillis();
      if (diff !== 0) return diff;
    } else if (a.startDate !== null) {
      return -1;
    } else if (b.startDate !== null) {
      return 1;
    }

    return (
      DateTime.fromISO(a.createdAt).toMillis() -
      DateTime.fromISO(b.createdAt).toMillis()
    );
  });
}

export function sprintStageOf(
  statuses: SprintStatus[],
  statusId: string | null | undefined,
): SprintStatusType | undefined {
  return statuses.find((status) => status.id === statusId)?.sprintStatusType;
}

/** The sprints that can still take issues: the active one, planned, drafts. */
export function plannableSprints(
  sprints: Sprint[],
  statuses: SprintStatus[],
): Sprint[] {
  const stages = new Map(
    statuses.map((status) => [status.id, status.sprintStatusType]),
  );
  const stageOf = (sprint: Sprint) =>
    stages.get(sprint.sprintStatusId ?? '') ?? SprintStatusType.Done;

  return sortSprints(
    sprints.filter((sprint) => stageOf(sprint) !== SprintStatusType.Done),
  ).sort((a, b) => stageOf(b) - stageOf(a));
}
