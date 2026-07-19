import { Component, computed, inject } from '@angular/core';
import { PriorityLevelQuery } from '../../libs/queries';
import { PriorityLevelMutation } from '../../libs/mutations';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { EditPriorityPopover } from '../edit-priority-popover/edit-priority-popover';
import { DeletePriorityAlertDialog } from '../delete-priority-alert-dialog/delete-priority-alert-dialog';
import { NewPriorityPopover } from '../new-priority-popover/new-priority-popover';
import { params } from '@signality/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronsUpDown, lucideGripVertical } from '@ng-icons/lucide';
import {
  colorTextMapping,
  compareOrder,
  generateLexicographicalOrder,
  priorityLevelIconMapping,
} from '../../libs/utils';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { PriorityLevel } from '../../libs/types';

@Component({
  selector: 'vel-priority-settings',
  imports: [
    EditPriorityPopover,
    DeletePriorityAlertDialog,
    NewPriorityPopover,
    NgIcon,
    HlmSkeletonImports,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
  ],
  templateUrl: './priority-settings.html',
  styleUrl: './priority-settings.css',
})
export class PrioritySettings {
  private priorityQueryService = inject(PriorityLevelQuery);
  private priorityMutationService = inject(PriorityLevelMutation);

  protected readonly colorClass = colorTextMapping;
  protected readonly gripIcon = lucideGripVertical;

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly priorityQuery = injectQuery(() => ({
    ...this.priorityQueryService.getWorkspacePriorityLevels(
      this.workspaceId()!,
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly priorityLevels = this.priorityQuery.data;

  readonly orderedPriorityLevels = computed(() => {
    const priorityLevels = this.priorityLevels();
    if (!priorityLevels) return priorityLevels;

    return [...priorityLevels].sort((a, b) => compareOrder(a.order, b.order));
  });

  readonly lastOrder = computed(
    () => this.orderedPriorityLevels()?.at(-1)?.order ?? null,
  );

  private readonly reorderMutation = injectMutation(() => ({
    ...this.priorityMutationService.reorder(this.workspaceId() ?? ''),
  }));

  protected readonly skeletonRows = [0, 1, 2];

  reorder(event: CdkDragDrop<PriorityLevel[]>) {
    if (event.previousIndex === event.currentIndex) return;

    const items = [...(this.orderedPriorityLevels() ?? [])];
    moveItemInArray(items, event.previousIndex, event.currentIndex);

    const order = generateLexicographicalOrder(
      items[event.currentIndex - 1]?.order ?? null,
      items[event.currentIndex + 1]?.order ?? null,
    );

    this.reorderMutation.mutate({ id: items[event.currentIndex].id, order });
  }

  getIcon(icon: string) {
    if (!icon || icon === '') return lucideChevronsUpDown;

    return priorityLevelIconMapping[icon] ?? lucideChevronsUpDown;
  }
}
