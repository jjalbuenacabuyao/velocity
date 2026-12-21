import { DateTime } from 'luxon';
import { Sprint } from '@_shared/types';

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
