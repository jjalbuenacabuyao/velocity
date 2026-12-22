import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { SprintStatusQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query';
import { SprintStatus, SprintStatusType } from '@_shared/types';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleDashed } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import {
  colorTextMapping,
  compareOrder,
  sprintStatusIconMapping,
} from '@_shared/utils';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';

import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-sprint-status-selection',
  imports: [
    HlmComboboxImports,
    HlmButtonImports,
    HlmFieldImports,
    NgIcon,
    HlmTooltipImports,
  ],
  templateUrl: './sprint-status-selection.html',
  styleUrl: './sprint-status-selection.css',
})
export class SprintStatusSelection implements FormValueControl<string> {
  protected readonly controlId = nextControlId('sprint-status');

  readonly iconOnly = input(false);
  readonly plain = input(false);
  readonly align = input<'start' | 'end'>('end');
  readonly block = input(false);
  readonly sprintStatusId = input<string | null>(null);
  readonly readonly = input(false);
  // For a new sprint, which starts with the first status unless one is picked.
  // An existing sprint without one shows that it has none.
  readonly selectFirst = input(false);

  private sprintStatusQueryService = inject(SprintStatusQuery);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly sprintStatusQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly sprintStatuses = this.sprintStatusQuery.data;

  protected readonly colorClass = colorTextMapping;
  protected readonly draftType = SprintStatusType.Draft;
  protected readonly noStatusIcon = lucideCircleDashed;

  readonly orderedSprintStatuses = computed(() => {
    const sprintStatuses = this.sprintStatuses();
    if (!sprintStatuses) return sprintStatuses;

    return [...sprintStatuses].sort(
      (a, b) =>
        a.sprintStatusType - b.sprintStatusType ||
        compareOrder(a.order, b.order),
    );
  });

  readonly selectedSprintStatus = signal<SprintStatus | null>(null);
  readonly value = model<string>('');
  readonly sprintStatusIdChanged = output<string>();

  private emitSprintStatusId = effect(() => {
    const selectedSprintStatus = this.selectedSprintStatus();
    if (!selectedSprintStatus) return;
    this.value.update(() => selectedSprintStatus.id);
    this.sprintStatusIdChanged.emit(selectedSprintStatus.id);
  });

  private refetchedFor: string | null = null;

  private setDefaultSprintStatus = effect(() => {
    const sprintStatuses = this.orderedSprintStatuses();
    const sprintStatusId = this.sprintStatusId();

    if (!sprintStatuses) return;

    if (sprintStatusId) {
      const sprintStatus = sprintStatuses.find((s) => s.id === sprintStatusId);
      this.selectedSprintStatus.set(sprintStatus ?? null);
      if (sprintStatus) {
        this.value.set(sprintStatus.id);
      } else if (this.refetchedFor !== sprintStatusId) {
        // Made since the statuses were fetched.
        this.refetchedFor = sprintStatusId;
        void untracked(() => this.sprintStatusQuery.refetch());
      }
    } else if (this.selectFirst() && sprintStatuses.length) {
      const firstSprintStatus = sprintStatuses[0];
      this.selectedSprintStatus.set(firstSprintStatus);
      this.value.set(firstSprintStatus.id);
    } else {
      this.selectedSprintStatus.set(null);
    }
  });

  getIcon(sprintStatusType: SprintStatusType) {
    return sprintStatusIconMapping[sprintStatusType] ?? lucideCircleDashed;
  }
}
