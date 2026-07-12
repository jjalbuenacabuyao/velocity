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
import { StatusQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Status, StatusType } from '../../types';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleDashed } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { colorTextMapping, compareOrder, statusIconMapping } from '../../utils';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';

@Component({
  selector: 'vel-status-selection',
  imports: [
    HlmComboboxImports,
    HlmButtonImports,
    HlmFieldImports,
    NgIcon,
    HlmTooltipImports,
  ],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelection implements FormValueControl<string> {
  readonly iconOnly = input(false);
  readonly plain = input(false);
  readonly block = input(false);
  readonly statusId = input<string | null>(null);

  private statusQueryService = inject(StatusQuery);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  protected readonly colorClass = colorTextMapping;

  readonly orderedStatuses = computed(() => {
    const statuses = this.statuses();
    if (!statuses) return statuses;

    return [...statuses].sort(
      (a, b) => a.statusType - b.statusType || compareOrder(a.order, b.order),
    );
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

  getIcon(statusType: StatusType) {
    return statusIconMapping[statusType] ?? lucideCircleDashed;
  }
}
