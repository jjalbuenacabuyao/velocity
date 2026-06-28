import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { StatusQuery, StatusTypeQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Status } from '../../types';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleDashed } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { statusIconMapping } from '../../utils';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';

@Component({
  selector: 'vel-status-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon, HlmTooltipImports],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelection implements FormValueControl<string> {
  readonly iconOnly = input(false);
  readonly statusId = input<string | null>(null);

  private statusQueryService = inject(StatusQuery);
  private statusTypeQueryService = inject(StatusTypeQuery);
  
  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  readonly statusTypeQuery = injectQuery(() => ({
    ...this.statusTypeQueryService.get(),
  }));
  readonly statustypes = this.statusTypeQuery.data;

  readonly statusIdMatching = computed(() => {
    const types = this.statustypes();
    if (!types) return null;

    const backlogId = types.find((t) => t.name.toLocaleLowerCase() === 'backlog')?.id;
    const doneId = types.find((t) => t.name.toLocaleLowerCase() === 'done')?.id;
    const inProgressId = types.find((t) => t.name.toLocaleLowerCase() === 'in progress')?.id;
    const cancelledId = types.find((t) => t.name.toLocaleLowerCase() === 'cancelled')?.id;

    return {
      backlog: backlogId,
      inProgress: inProgressId,
      done: doneId,
      cancelled: cancelledId,
    };
  });
  readonly orderedStatuses = computed(() => {
    const statuses = this.statuses();
    const matching = this.statusIdMatching();

    if (!statuses || !matching) return statuses;

    const statusTypeOrder = new Map<string, number>();
    [matching.backlog, matching.inProgress, matching.done, matching.cancelled].forEach(
      (statusTypeId, index) => {
        if (statusTypeId) statusTypeOrder.set(statusTypeId, index);
      },
    );

    return [...statuses].sort((a, b) => {
      const aOrder = statusTypeOrder.get(a.statusTypeId) ?? Number.MAX_SAFE_INTEGER;
      const bOrder = statusTypeOrder.get(b.statusTypeId) ?? Number.MAX_SAFE_INTEGER;

      return aOrder - bOrder;
    });
  });

  readonly selectedStatus = signal<Status | null>(null);
  readonly value = model<string>(''); // for signal form
  readonly statusIdChanged = output<string>();

  private emitStatusId = effect(() => {
    const selectedStatus = this.selectedStatus();
    if (!selectedStatus) return;
    this.value.update(() => selectedStatus.id);
    this.statusIdChanged.emit(selectedStatus.id);
  });

  private setDefaultStatus = effect(() => {
    const statuses = this.orderedStatuses();
    const statusId = this.statusId();

    if (!statuses) return;

    if (statusId) {
      const status = statuses.find((s) => s.id === statusId) ?? null;
      this.selectedStatus.set(status);
      this.value.update(() => status!.id);
    } else if (statuses.length) {
      const firstStatus = statuses[0];
      this.selectedStatus.set(firstStatus);
      this.value.update(() => firstStatus.id);
    }
  });

  getIcon(statusTypeId: string) {
    const matching = this.statusIdMatching();
    if (!matching) return lucideCircleDashed;

    switch (statusTypeId) {
      case matching.backlog:
        return statusIconMapping['backlog'];
      case matching.inProgress:
        return statusIconMapping['inProgress'];
      case matching.done:
        return statusIconMapping['done'];
      case matching.cancelled:
        return statusIconMapping['cancelled'];
      default:
        return lucideCircleDashed;
    }
  }
}
