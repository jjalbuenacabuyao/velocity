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
  untracked,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { PriorityLevelQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { PriorityLevel } from '@_shared/types';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronsUpDown, lucideMinus } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import {
  colorTextMapping,
  compareOrder,
  priorityLevelIconMapping,
} from '@_shared/utils';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';

import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-priority-level-selection',
  imports: [
    HlmComboboxImports,
    HlmButtonImports,
    HlmFieldImports,
    NgIcon,
    HlmTooltipImports,
  ],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSelection implements FormValueControl<string | null> {
  protected readonly controlId = nextControlId('priority-level');

  readonly priorityLevelId = input<string | null>(null);
  readonly iconOnly = input(false);
  readonly plain = input(false);
  readonly align = input<'start' | 'end'>('end');
  readonly block = input(false);

  private priorityLevelQueryService = inject(PriorityLevelQuery);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  protected readonly noPriorityIcon = lucideMinus;
  protected readonly colorClass = colorTextMapping;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  readonly orderedPriorityLevels = computed(() => {
    const priorityLevels = this.priorityLevels();
    if (!priorityLevels) return priorityLevels;

    return [...priorityLevels].sort((a, b) => compareOrder(a.order, b.order));
  });

  readonly selectedPriority = signal<PriorityLevel | null>(null);
  readonly value = model<string | null>(null);
  readonly priorityLevelIdChanged = output<string | null>();

  private readonly setDefaultPriorityLevel = effect(() => {
    const selectedPriorityId = this.priorityLevelId();
    if (!selectedPriorityId) {
      this.selectedPriority.set(null);
      this.value.set(null);
      return;
    }

    if (this.priorityLevelsQuery.isPending()) return;

    const priorityLevels = this.priorityLevels();
    if (!priorityLevels) return;

    const pl = priorityLevels.find((pl) => pl.id === selectedPriorityId);
    if (!pl || untracked(this.selectedPriority)?.id === pl.id) return;

    this.selectedPriority.set(pl);
    this.value.set(pl.id);
  });

  selectPriority(priority: PriorityLevel | null | undefined) {
    const selectedPriorityId = priority?.id ?? null;
    const selectedPriority = priority ?? null;

    this.selectedPriority.set(selectedPriority);
    this.value.set(selectedPriorityId);
    this.priorityLevelIdChanged.emit(selectedPriorityId);
  }

  getIcon(icon: string) {
    if (!icon || icon === '') return lucideChevronsUpDown;

    const plIcon = priorityLevelIconMapping[icon];
    if (plIcon) return plIcon;
    return lucideChevronsUpDown;
  }
}
