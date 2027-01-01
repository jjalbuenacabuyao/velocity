import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { storage } from '@signality/core/browser/storage';
import { DateTime } from 'luxon';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { ReportQuery } from '@core/queries';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { injectPageTitle } from '@core/navigation/page-title';
import { ReportUnit, Tally } from '@_shared/types';
import {
  ChartColumn,
  ColumnChart,
  ColumnSeries,
} from '@_shared/ui-widgets/column-chart/column-chart';
import { injectReportUnit } from '@_shared/ui-widgets/report-unit-toggle/report-unit';
import { ReportUnitToggle } from '@_shared/ui-widgets/report-unit-toggle/report-unit-toggle';
import { formatElapsed, shortDate, shortDateRange } from '@_shared/utils';

// The server takes no others.
const SPANS = [4, 12, 26, 52];

@Component({
  selector: 'vel-team-reports',
  imports: [
    RouterLink,
    HlmSelectImports,
    HlmSkeletonImports,
    ColumnChart,
    ReportUnitToggle,
  ],
  templateUrl: './team-reports.html',
  host: { class: 'block h-full overflow-y-auto' },
})
export class TeamReports {
  private readonly reportQueryService = inject(ReportQuery);
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly syncPageTitle = injectPageTitle(() => 'Reports');

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  protected readonly spans = SPANS;
  private readonly savedWeeks = storage('velocity:report-weeks', 12);
  protected readonly weeks = computed(() =>
    SPANS.includes(this.savedWeeks()) ? this.savedWeeks() : 12,
  );
  protected readonly spanLabel = (weeks: number) => `Last ${weeks} weeks`;

  private readonly reportQuery = injectQuery(() =>
    this.reportQueryService.getTeamReport(
      this.workspaceId(),
      this.teamId(),
      this.weeks(),
    ),
  );
  protected readonly report = this.reportQuery.data;
  protected readonly hasLoadError = this.reportQuery.isLoadingError;
  protected readonly isChangingSpan = this.reportQuery.isPlaceholderData;

  private readonly reportUnit = injectReportUnit(() => {
    const report = this.report();
    return (
      !!report &&
      (report.weeks.some(({ completed }) => completed.points > 0) ||
        report.sprints.some(({ committed }) => committed.points > 0))
    );
  });
  protected readonly unit = this.reportUnit.unit;
  protected readonly chooseUnit = this.reportUnit.choose;

  protected readonly velocitySeries: ColumnSeries[] = [
    { label: 'Committed', mark: 'soft' },
    { label: 'Completed', mark: 'strong' },
  ];
  protected readonly velocity = computed<ChartColumn[]>(() =>
    (this.report()?.sprints ?? []).map((sprint) => {
      const values = [
        sprint.committed[this.unit()],
        sprint.completed[this.unit()],
      ];
      return {
        id: sprint.id,
        label: sprint.title,
        title: sprint.title,
        values,
        texts: [
          ...values.map((value) => value.toLocaleString()),
          shortDate(sprint.finishedAt),
        ],
        link: [
          '/workspaces',
          this.workspaceId(),
          'teams',
          this.teamId(),
          'sprints',
          sprint.id,
        ],
      };
    }),
  );
  protected readonly averageVelocity = computed(() => {
    const sprints = this.report()?.sprints ?? [];
    const average = (of: 'committed' | 'completed') =>
      Math.round(
        (10 * sprints.reduce((sum, s) => sum + s[of][this.unit()], 0)) /
          sprints.length,
      ) / 10;

    return sprints.length > 0
      ? {
          completed: this.count(average('completed')),
          committed: average('committed').toLocaleString(),
        }
      : undefined;
  });

  protected readonly completedSeries = computed<ColumnSeries[]>(() => [
    { label: UNIT_LABELS[this.unit()], mark: 'strong' },
  ]);
  protected readonly otherUnit = computed<ReportUnit>(() =>
    this.unit() === 'points' ? 'issues' : 'points',
  );
  protected readonly completedDetails = computed(() => [
    UNIT_LABELS[this.otherUnit()],
  ]);
  protected readonly completed = computed<ChartColumn[]>(() =>
    (this.report()?.weeks ?? []).map(({ startsOn, completed }, index) => ({
      ...this.weekOf(startsOn, index),
      values: [completed[this.unit()]],
      texts: [
        completed[this.unit()].toLocaleString(),
        completed[this.otherUnit()].toLocaleString(),
      ],
    })),
  );
  protected readonly completedTotal = computed(() => {
    const total: Tally = { issues: 0, points: 0 };
    for (const { completed } of this.report()?.weeks ?? []) {
      total.issues += completed.issues;
      total.points += completed.points;
    }
    return total;
  });

  protected readonly cycleSeries: ColumnSeries[] = [
    { label: 'Median', mark: 'strong' },
  ];
  // Short ones would all be less than one day high.
  protected readonly cyclesInHours = computed(() =>
    (this.report()?.weeks ?? []).every(
      ({ medianHours }) => (medianHours ?? 0) < 48,
    ),
  );
  protected readonly cycles = computed<ChartColumn[]>(() =>
    (this.report()?.weeks ?? []).map(({ startsOn, medianHours }, index) => ({
      ...this.weekOf(startsOn, index),
      values: [
        medianHours === null
          ? null
          : medianHours / (this.cyclesInHours() ? 1 : 24),
      ],
      texts: [medianHours === null ? '—' : formatElapsed(medianHours)],
    })),
  );

  protected readonly formatElapsed = formatElapsed;

  protected selectSpan(weeks: unknown) {
    if (typeof weeks === 'number') this.savedWeeks.set(weeks);
  }

  protected count(amount: number, unit = this.unit()): string {
    return `${amount.toLocaleString()} ${amount === 1 ? unit.slice(0, -1) : unit}`;
  }

  private weekOf(startsOn: string, index: number) {
    const monday = DateTime.fromISO(startsOn);
    return {
      id: startsOn,
      label: monday.toFormat('MMM d'),
      title:
        index === this.report()!.weeks.length - 1
          ? 'This week so far'
          : shortDateRange(monday, monday.plus({ days: 6 })),
    };
  }
}

const UNIT_LABELS: Record<ReportUnit, string> = {
  points: 'Points',
  issues: 'Issues',
};
