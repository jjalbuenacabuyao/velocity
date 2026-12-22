import { Component, computed, inject, input, model } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideHistory,
  lucideRefreshCw,
} from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { AutomationQuery } from '@core/queries';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { Automation, AutomationRun } from '@_shared/types';
import { RunView } from '../run-view/run-view';
import { RunStatusBadge } from './run-status-badge';

/** The last 28 days of runs. Choosing one shows what each of its steps did. */
@Component({
  selector: 'vel-run-history',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTableImports,
    EmptyState,
    RunView,
    RunStatusBadge,
  ],
  templateUrl: './run-history.html',
  styleUrl: './run-history.css',
  providers: [
    provideIcons({ lucideArrowLeft, lucideHistory, lucideRefreshCw }),
  ],
})
export class RunHistory {
  private readonly automationQuery = inject(AutomationQuery);

  readonly automation = input.required<Automation>();
  readonly selectedRunId = model<string | null>(null);

  protected readonly historyIcon = lucideHistory;
  protected readonly skeletonRows = [0, 1, 2, 3];

  protected readonly runsQuery = injectQuery(() => ({
    ...this.automationQuery.getRuns(
      this.automation().workspaceId,
      this.automation().id,
    ),
    // Runs arrive from the queue while the page is open.
    refetchInterval: 15_000,
  }));

  protected readonly runs = computed(() => this.runsQuery.data() ?? []);
  protected readonly selected = computed(() =>
    this.runs().find((run) => run.id === this.selectedRunId()),
  );

  protected started(run: AutomationRun) {
    return DateTime.fromISO(run.startedAt).toLocaleString(
      DateTime.DATETIME_MED,
    );
  }

  protected relative(run: AutomationRun) {
    return DateTime.fromISO(run.startedAt).toRelative();
  }

  protected duration(run: AutomationRun) {
    const ms = DateTime.fromISO(run.finishedAt)
      .diff(DateTime.fromISO(run.startedAt))
      .as('milliseconds');

    return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
  }

  protected source(run: AutomationRun) {
    return { event: 'Change', schedule: 'Schedule', test: 'Test' }[run.source];
  }
}
