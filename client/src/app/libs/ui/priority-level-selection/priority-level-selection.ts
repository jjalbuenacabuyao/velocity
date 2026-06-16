import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { PriorityLevelQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { PriorityLevel } from '../../types';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronsUpDown,
  lucideEllipsis,
} from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { RouteParams } from '../../store';
import { priorityLevelIconMapping } from '../../utils';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

@Component({
  selector: 'vel-priority-level-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon, HlmTooltipImports],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSelection implements FormValueControl<string | null> {
  readonly priorityLevelId = input<string | null>(null);
  readonly iconOnly = input(false);

  private routeParams = inject(RouteParams);
  private priorityLevelQueryService = inject(PriorityLevelQuery);

  private readonly workspaceId = this.routeParams.workspaceId;
  protected readonly noPriorityIcon = lucideEllipsis;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  readonly selectedPriority = signal<PriorityLevel | null>(null);
  readonly value = model<string | null>(null); // for signal form
  readonly priorityLevelIdChanged = output<string | null>();

  private readonly setDefaultPriorityLevel = effect(() => {
    const selectedPriorityId = this.priorityLevelId();
    if (!selectedPriorityId || this.priorityLevelsQuery.isPending()) return;
    
    const priorityLevels = this.priorityLevels();
    if (!priorityLevels) return;

    const pl = priorityLevels.find(pl => pl.id === selectedPriorityId);
    if (!pl) return;

    this.selectedPriority.set(pl)
  })

  private readonly emitPriorityLevelId = effect(() => {
    const selectedPriorityId = this.selectedPriority() ? this.selectedPriority()!.id : null;
    this.value.update(() => selectedPriorityId);
    this.priorityLevelIdChanged.emit(selectedPriorityId);
  });

  getIcon(icon: string) {
    if (!icon || icon === '') return lucideChevronsUpDown;

    const plIcon = priorityLevelIconMapping[icon]
    if (plIcon) return plIcon;
    return lucideChevronsUpDown;
  }
}
