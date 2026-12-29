import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { SprintMutation } from '@core/mutations';
import { IssueQuery, StatusQuery } from '@core/queries';
import { IssueSummaryResponse, Sprint } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { CLOSED_STATUS_TYPES } from '@_shared/utils/issue-overdue';

const BACKLOG = 'backlog';
const STAY = 'stay';

export type SprintDestination = { id: string; title: string };

@Component({
  selector: 'vel-finish-sprint-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmSelectImports,
  ],
  templateUrl: './finish-sprint-dialog.html',
})
export class FinishSprintDialog {
  private readonly sprintMutationService = inject(SprintMutation);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly statusQueryService = inject(StatusQuery);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  /** The sprint to finish. The dialog is open while there is one. */
  readonly sprint = input<Sprint | null>(null);
  readonly statusId = input<string | null>(null);
  /** The sprints that can take its unfinished issues. */
  readonly sprints = input<SprintDestination[]>([]);
  readonly suggestedSprintId = input<string | null>(null);

  readonly closed = output();
  /** Emits the sprint that took the unfinished issues, if one did. */
  readonly finished = output<string | null>();

  // The last sprint, so that its name stays while the dialog closes.
  protected readonly shown = linkedSignal<Sprint | null, Sprint | null>({
    source: this.sprint,
    computation: (sprint, previous) => sprint ?? previous?.value ?? null,
  });

  private readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
  }));
  private readonly summaryQuery = injectQuery(() => ({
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
        groupBy: 'status',
        subIssues: true,
      },
    ),
    enabled: this.sprint() !== null,
  }));

  // The last counts, for the same reason: the issues have moved by then.
  private readonly summary = linkedSignal<
    { isOpen: boolean; data?: IssueSummaryResponse },
    IssueSummaryResponse | undefined
  >({
    source: () => ({
      isOpen: this.sprint() !== null,
      data: this.summaryQuery.isPlaceholderData()
        ? undefined
        : this.summaryQuery.data(),
    }),
    computation: ({ isOpen, data }, previous) =>
      isOpen ? data : previous?.value,
  });

  protected readonly isCounted = computed(
    () => this.statusQuery.data() !== undefined && this.summary() !== undefined,
  );
  protected readonly unfinishedCount = computed(() => {
    if (!this.isCounted()) return 0;

    const open = new Set(
      this.statusQuery
        .data()
        ?.filter((status) => !CLOSED_STATUS_TYPES.has(status.statusType))
        .map((status) => status.id),
    );

    return (this.summary()?.groups ?? [])
      .filter((group) => open.has(group.groupKey))
      .reduce((sum, group) => sum + group.count, 0);
  });
  protected readonly progress = computed(() => {
    if (this.summaryQuery.isError()) {
      return 'Couldn’t count its issues. Close this and try again.';
    }
    if (!this.isCounted()) return 'Counting its issues…';

    const total = this.summary()?.total ?? 0;
    if (total === 0) return 'It has no issues.';
    if (this.unfinishedCount() === 0) return 'Every issue is finished.';

    return `${total - this.unfinishedCount()} of ${total} issues are finished.`;
  });

  protected readonly destinations = computed<SprintDestination[]>(() => [
    ...this.sprints(),
    { id: BACKLOG, title: 'Backlog' },
    { id: STAY, title: `Leave them in ${this.shown()?.title}` },
  ]);
  protected readonly chosen = signal<string | null>(null);
  protected readonly destination = computed(
    () => this.chosen() ?? this.suggestedSprintId() ?? BACKLOG,
  );
  protected readonly destinationLabel = (id: string) =>
    this.destinations().find((option) => option.id === id)?.title ?? '';

  protected readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.finish(this.workspaceId(), this.teamId()),
  }));

  protected onClosed() {
    this.chosen.set(null);
    if (this.sprint()) this.closed.emit();
  }

  protected finish() {
    const sprint = this.sprint();
    const sprintStatusId = this.statusId();
    if (!sprint || !sprintStatusId) return;

    const destination = this.destination();
    const label =
      destination === BACKLOG
        ? 'the backlog'
        : this.destinationLabel(destination);
    const moveTo = destination === BACKLOG ? null : destination;

    this.mutation.mutate(
      {
        sprintId: sprint.id,
        sprintStatusId,
        ...(destination !== STAY && this.unfinishedCount() > 0 && { moveTo }),
      },
      {
        onSuccess: ({ moved }) => {
          toast.success(
            moved === 0
              ? `Finished ${sprint.title}`
              : `Finished ${sprint.title} and moved ${moved} ${moved === 1 ? 'issue' : 'issues'} to ${label}`,
          );
          this.finished.emit(moved > 0 ? moveTo : null);
        },
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }
}
