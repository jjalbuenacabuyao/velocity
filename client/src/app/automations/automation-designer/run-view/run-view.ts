import { Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DateTime } from 'luxon';
import { AutomationRun } from '@_shared/types';
import { injectWorkspaceRefs } from '../../workspace-refs';
import { FlowDraft, TOP } from '../flow-draft';
import { FlowDrawer } from '../flow-drawer/flow-drawer';
import { FlowSteps } from '../flow-steps/flow-steps';
import { TriggerCard } from '../trigger-card/trigger-card';
import { RunStatusBadge } from '../run-history/run-status-badge';

/**
 * One run, drawn as the flow it ran — as the automation was then — with what
 * each step did. The step that failed is shown in the drawer.
 */
@Component({
  selector: 'vel-run-view',
  imports: [RouterLink, FlowDrawer, FlowSteps, TriggerCard, RunStatusBadge],
  templateUrl: './run-view.html',
  styleUrl: './run-view.css',
  providers: [FlowDraft],
})
export class RunView {
  protected readonly draft = inject(FlowDraft);
  private readonly lookups = injectWorkspaceRefs();

  readonly run = input.required<AutomationRun>();
  readonly teamId = input.required<string>();
  readonly personal = input(false);

  protected readonly top = TOP;

  private readonly loadRun = effect(() => {
    const run = this.run();
    this.draft.mode.set('run');
    this.draft.load({
      name: '',
      teamId: this.teamId(),
      personal: this.personal(),
      enabled: true,
      trigger: run.trigger,
      steps: run.steps,
    });
    this.draft.results.set(
      new Map(run.results.map((result) => [result.stepId, result])),
    );
    const failed = run.results.find((result) => result.status === 'failed');
    if (failed) this.draft.show(failed.stepId);
  });

  protected readonly started = computed(() =>
    DateTime.fromISO(this.run().startedAt).toLocaleString(
      DateTime.DATETIME_MED_WITH_SECONDS,
    ),
  );

  protected readonly duration = computed(() => {
    const run = this.run();
    const ms = DateTime.fromISO(run.finishedAt)
      .diff(DateTime.fromISO(run.startedAt))
      .as('milliseconds');

    return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
  });

  protected readonly source = computed(
    () =>
      ({
        event: 'Triggered by a change',
        schedule: 'Started by its schedule',
        test: 'Test run',
      })[this.run().source],
  );

  protected sprintLink(sprint: NonNullable<AutomationRun['sprint']>) {
    return [
      '/workspaces',
      this.lookups.workspaceId(),
      'teams',
      sprint.teamId,
      'sprints',
      sprint.id,
    ];
  }

  protected issueLink(issue: NonNullable<AutomationRun['issue']>) {
    return [
      '/workspaces',
      this.lookups.workspaceId(),
      'teams',
      issue.teamId,
      'issues',
      issue.id,
    ];
  }
}
