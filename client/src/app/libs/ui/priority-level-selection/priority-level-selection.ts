import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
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

@Component({
  selector: 'vel-priority-level-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSelection {
  private activatedRoute = inject(ActivatedRoute);
  private priorityLevelQueryService = inject(PriorityLevelQuery)

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');
  protected readonly noPriorityIcon = lucideEllipsis;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(this.workspaceId!),
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  readonly selectedPriority = signal<PriorityLevel | null>(null);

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
