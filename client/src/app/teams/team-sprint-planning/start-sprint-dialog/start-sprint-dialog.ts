import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { SprintMutation } from '@core/mutations';
import { IssueQuery, SprintQuery, SprintStatusQuery } from '@core/queries';
import { Sprint, SprintStatusChange, SprintStatusType } from '@_shared/types';
import { apiErrorMessage, sprintStageOf } from '@_shared/utils';
import { amount } from '../amount';
import { sprintDateRange } from '../sprint-date-range';

@Component({
  selector: 'vel-start-sprint-dialog',
  imports: [HlmButtonImports, HlmDialogImports],
  templateUrl: './start-sprint-dialog.html',
})
export class StartSprintDialog {
  private readonly sprintMutationService = inject(SprintMutation);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  /** The sprint to start. The dialog is open while there is one. */
  readonly change = input<SprintStatusChange | null>(null);

  readonly closed = output();
  readonly finishOther = output<Sprint>();

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId(),
      this.teamId(),
    ),
  }));
  private readonly sprintStatusesQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId(),
    ),
  }));

  protected readonly sprint = computed(
    () =>
      this.sprintsQuery
        .data()
        ?.find((sprint) => sprint.id === this.change()?.sprintId) ?? null,
  );

  // The last sprint, so that its name stays while the dialog closes.
  protected readonly shown = linkedSignal<Sprint | null, Sprint | null>({
    source: this.sprint,
    computation: (sprint, previous) => sprint ?? previous?.value ?? null,
  });

  private stageOf(sprint: Sprint | null) {
    return sprintStageOf(
      this.sprintStatusesQuery.data() ?? [],
      sprint?.sprintStatusId,
    );
  }

  protected readonly otherActive = computed(
    () =>
      this.sprintsQuery
        .data()
        ?.find(
          (sprint) =>
            sprint.id !== this.shown()?.id &&
            this.stageOf(sprint) === SprintStatusType.Active,
        ) ?? null,
  );

  private readonly totalsQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      {
        filters: [
          {
            field: 'sprint',
            operator: 'is',
            values: [this.shown()?.id ?? ''],
          },
        ],
        search: '',
        groupBy: 'assignee',
        subIssues: true,
      },
    ),
    enabled: this.sprint() !== null,
  }));

  protected readonly facts = computed<string[]>(() => {
    const sprint = this.shown();
    const totals = this.totalsQuery.isPlaceholderData()
      ? undefined
      : this.totalsQuery.data();
    if (!sprint || !totals) return [];

    const used = totals.storyPointsSum;
    const points = sprint.capacity
      ? `${used} of ${amount(sprint.capacity, 'point')}`
      : amount(used, 'point');
    const facts = [
      totals.total === 0
        ? 'No issues in it yet'
        : `${amount(totals.total, 'issue')}, ${points}`,
    ];

    if (sprint.capacity && used > sprint.capacity) {
      facts.push(`${amount(used - sprint.capacity, 'point')} over capacity`);
    }
    if (totals.unestimated > 0) {
      facts.push(`${amount(totals.unestimated, 'issue')} not estimated`);
    }
    facts.push(sprintDateRange(sprint) || 'No dates set');
    if (this.stageOf(sprint) === SprintStatusType.Draft) {
      facts.push('It’s a draft now, so your team will start to see it');
    }

    return facts;
  });

  protected readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId(),
      this.teamId(),
      this.shown()?.id ?? '',
    ),
  }));

  // Also runs when the page closes it to finish another sprint first.
  protected onClosed() {
    if (this.sprint()) this.closed.emit();
  }

  protected start() {
    const sprint = this.sprint();
    const sprintStatusId = this.change()?.statusId;
    if (!sprint || !sprintStatusId) return;

    this.mutation.mutate(
      { sprintStatusId },
      {
        onSuccess: () => {
          toast.success(`Started ${sprint.title}`);
          this.closed.emit();
        },
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }
}
