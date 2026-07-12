import { Component, computed, inject } from '@angular/core';
import { StatusQuery } from '../../libs/queries';
import { StatusMutation } from '../../libs/mutations';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleDashed,
  lucideGripVertical,
  lucidePlus,
} from '@ng-icons/lucide';
import {
  colorMapping,
  compareOrder,
  generateLexicographicalOrder,
  statusIconMapping,
} from '../../libs/utils';
import { Status, StatusType } from '../../libs/types';
import { NewStatusPopover } from '../new-status-popover/new-status-popover';
import { EditStatusPopover } from '../edit-status-popover/edit-status-popover';
import { DeleteStatusAlertDialog } from '../delete-status-alert-dialog/delete-status-alert-dialog';
import { params } from '@signality/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';

@Component({
  selector: 'vel-status-settings',
  imports: [
    HlmButtonImports,
    NgIcon,
    NewStatusPopover,
    EditStatusPopover,
    DeleteStatusAlertDialog,
    HlmSkeletonImports,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
  ],
  templateUrl: './status-settings.html',
  styleUrl: './status-settings.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class StatusSettings {
  private statusQueryService = inject(StatusQuery);
  private statusMutationService = inject(StatusMutation);

  protected readonly colorClass = colorMapping;
  protected readonly gripIcon = lucideGripVertical;

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  readonly statusTypes = [
    { value: StatusType.Backlog, name: 'Backlog' },
    { value: StatusType.InProgress, name: 'In Progress' },
    { value: StatusType.Done, name: 'Done' },
    { value: StatusType.Cancelled, name: 'Cancelled' },
    { value: StatusType.Duplicate, name: 'Duplicate' },
  ];

  protected readonly skeletonGroups = [0, 1, 2];
  protected readonly skeletonRows = [0, 1];

  private readonly reorderMutation = injectMutation(() => ({
    ...this.statusMutationService.reorder(this.workspaceId() ?? ''),
  }));

  readonly statusByType = computed(() => {
    if (this.statusQuery.isPending()) return null;

    const statuses = this.statuses();
    if (statuses === undefined) return null;

    return this.statusTypes.map((t) => ({
      ...t,
      statuses: statuses
        .filter((s) => s.statusType === t.value)
        .sort((a, b) => compareOrder(a.order, b.order)),
    }));
  });

  reorder(list: Status[], event: CdkDragDrop<Status[]>) {
    if (event.previousIndex === event.currentIndex) return;

    const items = [...list];
    moveItemInArray(items, event.previousIndex, event.currentIndex);

    const order = generateLexicographicalOrder(
      items[event.currentIndex - 1]?.order ?? null,
      items[event.currentIndex + 1]?.order ?? null,
    );

    this.reorderMutation.mutate({ id: items[event.currentIndex].id, order });
  }

  getIcon(statusType: StatusType) {
    return statusIconMapping[statusType] ?? lucideCircleDashed;
  }
}
