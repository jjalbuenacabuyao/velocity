import { Component, computed, inject } from '@angular/core';
import { SprintStatusQuery } from '@core/queries';
import { SprintStatusMutation } from '@core/mutations';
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
  sprintStatusIconMapping,
} from '@_shared/utils';
import { SprintStatus, SprintStatusType } from '@_shared/types';
import { NewSprintStatusPopover } from '../new-sprint-status-popover/new-sprint-status-popover';
import { EditSprintStatusPopover } from '../edit-sprint-status-popover/edit-sprint-status-popover';
import { DeleteSprintStatusAlertDialog } from '../delete-sprint-status-alert-dialog/delete-sprint-status-alert-dialog';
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
  selector: 'vel-sprint-status-settings',
  imports: [
    HlmButtonImports,
    NgIcon,
    NewSprintStatusPopover,
    EditSprintStatusPopover,
    DeleteSprintStatusAlertDialog,
    HlmSkeletonImports,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
  ],
  templateUrl: './sprint-status-settings.html',
  styleUrl: './sprint-status-settings.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class SprintStatusSettings {
  private sprintStatusQueryService = inject(SprintStatusQuery);
  private sprintStatusMutationService = inject(SprintStatusMutation);

  protected readonly colorClass = colorMapping;
  protected readonly gripIcon = lucideGripVertical;

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly sprintStatusQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly sprintStatuses = this.sprintStatusQuery.data;

  readonly sprintStatusTypes = [
    { value: SprintStatusType.Draft, name: 'Draft' },
    { value: SprintStatusType.Planning, name: 'Planning' },
    { value: SprintStatusType.Active, name: 'Active' },
    { value: SprintStatusType.Done, name: 'Done' },
  ];

  protected readonly skeletonGroups = [0, 1, 2, 3];
  protected readonly skeletonRows = [0, 1];

  private readonly reorderMutation = injectMutation(() => ({
    ...this.sprintStatusMutationService.reorder(this.workspaceId() ?? ''),
  }));

  readonly sprintStatusByType = computed(() => {
    if (this.sprintStatusQuery.isPending()) return null;

    const sprintStatuses = this.sprintStatuses();
    if (sprintStatuses === undefined) return null;

    return this.sprintStatusTypes.map((t) => ({
      ...t,
      sprintStatuses: sprintStatuses
        .filter((s) => s.sprintStatusType === t.value)
        .sort((a, b) => compareOrder(a.order, b.order)),
    }));
  });

  reorder(list: SprintStatus[], event: CdkDragDrop<SprintStatus[]>) {
    if (event.previousIndex === event.currentIndex) return;

    const items = [...list];
    moveItemInArray(items, event.previousIndex, event.currentIndex);

    const order = generateLexicographicalOrder(
      items[event.currentIndex - 1]?.order ?? null,
      items[event.currentIndex + 1]?.order ?? null,
    );

    this.reorderMutation.mutate({ id: items[event.currentIndex].id, order });
  }

  getIcon(sprintStatusType: SprintStatusType) {
    return sprintStatusIconMapping[sprintStatusType] ?? lucideCircleDashed;
  }
}
