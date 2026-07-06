import { Component, computed, inject } from '@angular/core';
import { PriorityLevelQuery } from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { EditPriorityPopover } from '../edit-priority-popover/edit-priority-popover';
import { DeletePriorityAlertDialog } from '../delete-priority-alert-dialog/delete-priority-alert-dialog';
import { NewPriorityPopover } from '../new-priority-popover/new-priority-popover';
import { params } from '@signality/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronsUpDown } from '@ng-icons/lucide';
import { colorTextMapping, priorityLevelIconMapping } from '../../libs/utils';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';

@Component({
  selector: 'vel-priority-settings',
  imports: [
    EditPriorityPopover,
    DeletePriorityAlertDialog,
    NewPriorityPopover,
    NgIcon,
    HlmSkeletonImports,
  ],
  templateUrl: './priority-settings.html',
  styleUrl: './priority-settings.css',
})
export class PrioritySettings {
  private priorityQueryService = inject(PriorityLevelQuery);

  protected readonly colorClass = colorTextMapping;

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly priorityQuery = injectQuery(() => ({
    ...this.priorityQueryService.getWorkspacePriorityLevels(
      this.workspaceId()!,
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly priorityLevels = this.priorityQuery.data;

  protected readonly skeletonRows = [0, 1, 2];

  getIcon(icon: string) {
    if (!icon || icon === '') return lucideChevronsUpDown;

    return priorityLevelIconMapping[icon] ?? lucideChevronsUpDown;
  }
}
