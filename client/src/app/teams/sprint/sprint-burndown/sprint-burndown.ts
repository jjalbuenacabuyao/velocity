import { Component, computed, inject, input } from '@angular/core';
import {
  AccordionContent,
  AccordionGroup,
  AccordionPanel,
  AccordionTrigger,
} from '@angular/aria/accordion';
import { injectQuery } from '@tanstack/angular-query';
import { DateTime } from 'luxon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { ReportQuery } from '@core/queries';
import { Sprint, SprintStanding } from '@_shared/types';
import {
  ChartAxisLabel,
  ChartFigure,
  ChartFrame,
  ChartReading,
} from '@_shared/ui-widgets/chart-frame/chart-frame';
import { injectReportUnit } from '@_shared/ui-widgets/report-unit-toggle/report-unit';
import { ReportUnitToggle } from '@_shared/ui-widgets/report-unit-toggle/report-unit-toggle';
import { chartTicks } from '@_shared/utils';

@Component({
  selector: 'vel-sprint-burndown',
  imports: [
    AccordionContent,
    AccordionGroup,
    AccordionPanel,
    AccordionTrigger,
    NgIcon,
    HlmSkeletonImports,
    ChartFrame,
    ReportUnitToggle,
  ],
  viewProviders: [provideIcons({ lucideChevronRight })],
  templateUrl: './sprint-burndown.html',
})
export class SprintBurndown {
  private readonly reportQueryService = inject(ReportQuery);

  /** One that has started. */
  readonly sprint = input.required<Sprint>();

  private readonly reportQuery = injectQuery(() =>
    this.reportQueryService.getSprintReport(
      this.sprint().workspaceId,
      this.sprint().id,
    ),
  );
  protected readonly report = this.reportQuery.data;
  protected readonly isPending = this.reportQuery.isPending;
  protected readonly hasLoadError = this.reportQuery.isLoadingError;

  private readonly reportUnit = injectReportUnit(() => {
    const report = this.report();
    return (
      !!report &&
      [report.start, ...report.days].some(({ scope }) => scope.points > 0)
    );
  });
  protected readonly unit = this.reportUnit.unit;
  protected readonly chooseUnit = this.reportUnit.choose;

  // The sprint as it began, and then as each day ended.
  private readonly standings = computed<SprintStanding[]>(() => {
    const report = this.report();
    return report ? [report.start, ...report.days] : [];
  });
  protected readonly left = computed(() =>
    this.standings().map(
      ({ scope, done }) => scope[this.unit()] - done[this.unit()],
    ),
  );

  private readonly firstDay = computed(() =>
    DateTime.fromISO(this.report()?.days[0].date ?? ''),
  );
  private readonly plannedDays = computed(() => {
    const { endDate } = this.sprint();
    if (!endDate) return 0;

    const days = DateTime.fromISO(endDate).diff(this.firstDay(), 'days').days;
    return Math.max(0, Math.round(days) + 1);
  });
  private readonly shownDays = computed(() =>
    Math.max(this.standings().length - 1, this.plannedDays(), 1),
  );

  protected readonly tiles = computed(() => {
    const unit = this.unit();
    const [start] = this.standings();
    const now = this.standings().at(-1)!;
    const change = now.scope[unit] - start.scope[unit];

    return [
      { label: 'Committed', value: start.scope[unit].toLocaleString() },
      {
        label: 'Scope change',
        value:
          change === 0
            ? '0'
            : `${change > 0 ? '+' : '−'}${Math.abs(change).toLocaleString()}`,
      },
      { label: 'Done', value: now.done[unit].toLocaleString() },
      {
        label: this.report()?.finishedAt ? 'Not finished' : 'Left',
        value: (now.scope[unit] - now.done[unit]).toLocaleString(),
      },
    ];
  });

  protected readonly figures = computed<ChartFigure[]>(() => [
    { label: 'Left', mark: 'line' },
    ...(this.plannedDays() > 0
      ? [{ label: 'Even pace', mark: 'dashed' as const }]
      : []),
    { label: 'Done' },
    { label: 'In the sprint' },
  ]);

  protected readonly readings = computed<ChartReading[]>(() => {
    const unit = this.unit();
    return this.standings().map(({ scope, done }, index) => ({
      title: this.titleOf(index),
      at: this.positionOf(index),
      values: [
        scope[unit] - done[unit],
        ...(this.plannedDays() > 0 ? [this.evenPaceAt(index)] : []),
        done[unit],
        scope[unit],
      ].map((value) => value.toLocaleString()),
    }));
  });

  protected readonly axisLabels = computed<ChartAxisLabel[]>(() =>
    Array.from({ length: this.shownDays() + 1 }, (_, index) => ({
      text: index === 0 ? 'Start' : this.dayOf(index).toFormat('MMM d'),
      at: this.positionOf(index),
    })),
  );

  protected readonly ticks = computed(() =>
    chartTicks(Math.max(0, ...this.left())),
  );
  private readonly highest = computed(() => this.ticks().at(-1)!);

  // In percentages of the plot, from its top left corner.
  protected readonly line = computed(() =>
    this.left().map((left, index) => ({
      x: 100 * this.positionOf(index),
      y: 100 - (100 * left) / this.highest(),
    })),
  );
  protected readonly linePoints = computed(() =>
    this.line()
      .map(({ x, y }) => `${x},${y}`)
      .join(' '),
  );
  protected readonly areaPoints = computed(
    () => `0,100 ${this.linePoints()} ${this.line().at(-1)?.x ?? 0},100`,
  );
  protected readonly evenPace = computed(() =>
    this.plannedDays() > 0 && this.left()[0] > 0
      ? {
          y: 100 - (100 * this.left()[0]) / this.highest(),
          x: 100 * this.positionOf(this.plannedDays()),
        }
      : undefined,
  );

  private evenPaceAt(index: number): number {
    const share = Math.max(0, 1 - index / this.plannedDays());
    return Math.round(this.left()[0] * share * 10) / 10;
  }

  private positionOf(index: number): number {
    return index / this.shownDays();
  }

  private dayOf(index: number): DateTime {
    return this.firstDay().plus({ days: index - 1 });
  }

  private titleOf(index: number): string {
    if (index === 0) return 'Start of the sprint';

    const day = this.dayOf(index).toFormat('ccc, MMM d');
    if (index < this.standings().length - 1) return day;
    return this.report()?.finishedAt ? `${day}, when finished` : 'Today so far';
  }
}
