import { computed } from '@angular/core';
import { storage } from '@signality/core/browser/storage';
import { ReportUnit } from '@_shared/types';

/**
 * What the reports count by, which is remembered. Until someone chooses, it is
 * points where there are any.
 */
export function injectReportUnit(hasPoints: () => boolean) {
  const chosen = storage<ReportUnit | null>('velocity:report-unit', null);

  return {
    unit: computed<ReportUnit>(
      () => chosen() ?? (hasPoints() ? 'points' : 'issues'),
    ),
    choose: (unit: ReportUnit) => chosen.set(unit),
  };
}
