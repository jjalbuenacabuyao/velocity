import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  model,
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
import {
  IssueQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
} from '@core/queries';
import {
  IssueSummaryResponse,
  Sprint,
  SprintStatusChange,
  SprintStatusType,
} from '@_shared/types';
import {
  apiErrorMessage,
  plannableSprints,
  sprintStageOf,
} from '@_shared/utils';
import { CLOSED_STATUS_TYPES } from '@_shared/utils/issue-overdue';

const BACKLOG = 'backlog';
const STAY = 'stay';

type SprintDestination = { id: string; title: string };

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
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  /** The sprint to finish. The dialog is open while there is one. */
  readonly change = model<SprintStatusChange | null>(null);
  /** Offered first, instead of the next planned sprint. */
  readonly suggestedSprintId = input<string | null>(null);

  /** Emits the sprint that took the unfinished issues, if one did. */
  readonly finished = output<string | null>();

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
        // No list shows them, but the unfinished ones move too.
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

  private readonly otherSprints = computed(() => {
    const statuses = this.sprintStatusesQuery.data() ?? [];

    return plannableSprints(this.sprintsQuery.data() ?? [], statuses)
      .filter((sprint) => sprint.id !== this.shown()?.id)
      .map((sprint) => ({
        ...sprint,
        stage: sprintStageOf(statuses, sprint.sprintStatusId),
      }));
  });
  protected readonly destinations = computed<SprintDestination[]>(() => [
    ...this.otherSprints().map(({ id, title, stage }) => ({
      id,
      title: stage === SprintStatusType.Draft ? `${title} (draft)` : title,
    })),
    { id: BACKLOG, title: 'Backlog' },
    { id: STAY, title: `Leave them in ${this.shown()?.title}` },
  ]);
  protected readonly chosen = signal<string | null>(null);
  protected readonly destination = computed(
    () =>
      this.chosen() ??
      this.suggestedSprintId() ??
      this.otherSprints().find(
        ({ stage }) => stage === SprintStatusType.Planning,
      )?.id ??
      BACKLOG,
  );
  protected readonly destinationLabel = (id: string) =>
    this.destinations().find((option) => option.id === id)?.title ?? '';

  protected readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.finish(this.workspaceId(), this.teamId()),
  }));

  protected onClosed() {
    this.chosen.set(null);
    this.change.set(null);
  }

  protected finish() {
    const sprint = this.sprint();
    const sprintStatusId = this.change()?.statusId;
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
          this.change.set(null);
          this.finished.emit(moved > 0 ? moveTo : null);
        },
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }
}
