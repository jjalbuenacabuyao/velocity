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
import { StatusQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query';
import { Status, StatusType } from '@_shared/types';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleDashed } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import {
  colorTextMapping,
  compareOrder,
  statusIconMapping,
} from '@_shared/utils';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';

import { nextControlId } from '@_shared/utils/control-id';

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
})
export class StatusSelection implements FormValueControl<string> {
  protected readonly controlId = nextControlId('status');

  readonly iconOnly = input(false);
  readonly plain = input(false);
  readonly align = input<'start' | 'end'>('end');
  readonly block = input(false);
  readonly statusId = input<string | null>(null);
  /** Lets it stay empty, where it would start with the first status. */
  readonly optional = input(false);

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
  readonly value = model<string>('');
  readonly statusIdChanged = output<string>();

  private setDefaultStatus = effect(() => {
    const statuses = this.orderedStatuses();
    const statusId = this.statusId();

    if (!statuses) return;

    const status = statusId
      ? (statuses.find((s) => s.id === statusId) ?? null)
      : this.optional()
        ? null
        : (statuses[0] ?? null);

    if (!status || untracked(this.selectedStatus)?.id === status.id) return;

    this.selectedStatus.set(status);
    this.value.set(status.id);
  });

  selectStatus(status: Status | null | undefined) {
    if (!status && !this.optional()) return;

    const statusId = status?.id ?? '';
    this.selectedStatus.set(status ?? null);
    this.value.set(statusId);
    this.statusIdChanged.emit(statusId);
  }

  protected readonly noStatusIcon = lucideCircleDashed;

  getIcon(statusType: StatusType) {
    return statusIconMapping[statusType] ?? lucideCircleDashed;
  }
}
