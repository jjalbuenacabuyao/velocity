import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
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
import {
  lucideBan,
  lucideCircleCheck,
  lucideCircleDashed,
  lucideContrast,
} from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { RouteParams } from '../../store';

@Component({
  selector: 'vel-status-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelection implements FormValueControl<string> {
  private statusQueryService = inject(StatusQuery);
  private statusTypeQueryService = inject(StatusTypeQuery);
  private routeParams = inject(RouteParams);

  private readonly workspaceId = this.routeParams.workspaceId;

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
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

  readonly selectedStatus = signal<Status | null>(null);
  readonly value = model<string>(''); // for signal form
  readonly statusIdChanged = output<string>();

  private emitStatusId = effect(() => {
    const selectedStatus = this.selectedStatus();
    if (!selectedStatus) return;
    this.value.update(() => selectedStatus.id)
    this.statusIdChanged.emit(selectedStatus.id)
  })

  private setFirstStatusAsDefaultValue = effect(() => {
    const statuses = this.statuses();
    if (statuses && statuses.length) {
      const firstStatus = statuses[0];
      this.selectedStatus.set(firstStatus);
      this.value.update(() => firstStatus.id)
    }
  });

  getIcon(statusTypeId: string) {
    const matching = this.statusIdMatching();
    if (!matching) return lucideCircleDashed;

    switch (statusTypeId) {
      case matching.backlog:
        return lucideCircleDashed;
      case matching.inProgress:
        return lucideContrast;
      case matching.done:
        return lucideCircleCheck;
      case matching.cancelled:
        return lucideBan;
      default:
        return lucideCircleDashed;
    }
  }
}
