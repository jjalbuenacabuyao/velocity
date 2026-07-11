import { Component, computed, inject } from '@angular/core';
import { SprintStatusQuery } from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleDashed, lucidePlus } from '@ng-icons/lucide';
import { colorMapping, sprintStatusIconMapping } from '../../libs/utils';
import { SprintStatusType } from '../../libs/types';
import { NewSprintStatusPopover } from '../new-sprint-status-popover/new-sprint-status-popover';
import { EditSprintStatusPopover } from '../edit-sprint-status-popover/edit-sprint-status-popover';
import { DeleteSprintStatusAlertDialog } from '../delete-sprint-status-alert-dialog/delete-sprint-status-alert-dialog';
import { params } from '@signality/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';

@Component({
  selector: 'vel-sprint-status-settings',
  imports: [
    HlmButtonImports,
    NgIcon,
    NewSprintStatusPopover,
    EditSprintStatusPopover,
    DeleteSprintStatusAlertDialog,
    HlmSkeletonImports,
  ],
  templateUrl: './sprint-status-settings.html',
  styleUrl: './sprint-status-settings.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class SprintStatusSettings {
  private sprintStatusQueryService = inject(SprintStatusQuery);

  protected readonly colorClass = colorMapping;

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
    { value: SprintStatusType.Active, name: 'Active' },
    { value: SprintStatusType.Done, name: 'Done' },
  ];

  protected readonly skeletonGroups = [0, 1, 2];
  protected readonly skeletonRows = [0, 1];

  readonly sprintStatusByType = computed(() => {
    if (this.sprintStatusQuery.isPending()) return null;

    const sprintStatuses = this.sprintStatuses();
    if (sprintStatuses === undefined) return null;

    return this.sprintStatusTypes.map((t) => ({
      ...t,
      sprintStatuses: sprintStatuses.filter(
        (s) => s.sprintStatusType === t.value,
      ),
    }));
  });

  getIcon(sprintStatusType: SprintStatusType) {
    return sprintStatusIconMapping[sprintStatusType] ?? lucideCircleDashed;
  }
}
