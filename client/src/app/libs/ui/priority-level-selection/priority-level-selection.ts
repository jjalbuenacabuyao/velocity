import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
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
  lucideChevronDown,
  lucideChevronsUp,
  lucideChevronsUpDown,
  lucideChevronUp,
  lucideCircleAlert,
  lucideEllipsis,
} from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { RouteParams } from '../../store';

@Component({
  selector: 'vel-priority-level-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSelection implements FormValueControl<string | null> {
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

  private readonly emitPriorityLevelId = effect(() => {
    const selectedPriorityId = this.selectedPriority() ? this.selectedPriority()!.id : null;
    this.value.update(() => selectedPriorityId);
    this.priorityLevelIdChanged.emit(selectedPriorityId);
  });

  getIcon(icon: string) {
    if (!icon || icon === '') return lucideChevronsUpDown;

    switch (icon) {
      case 'chevrons-up-down':
        return lucideChevronsUpDown;
      case 'chevron-down':
        return lucideChevronDown;
      case 'chevron-up':
        return lucideChevronUp;
      case 'chevrons-up':
        return lucideChevronsUp;
      case 'circle-alert':
        return lucideCircleAlert;
      default:
        return lucideChevronsUpDown;
    }
  }
}
