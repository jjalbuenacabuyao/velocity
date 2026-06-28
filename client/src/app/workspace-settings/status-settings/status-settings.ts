import { Component, computed, inject } from '@angular/core';
import { StatusQuery, StatusTypeQuery } from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleDashed, lucidePlus } from '@ng-icons/lucide';
import { statusIconMapping } from '../../libs/utils';
import { NewStatusPopover } from '../new-status-popover/new-status-popover';
import { EditStatusPopover } from '../edit-status-popover/edit-status-popover';
import { DeleteStatusAlertDialog } from '../delete-status-alert-dialog/delete-status-alert-dialog';
import { params } from '@signality/core';

@Component({
  selector: 'vel-status-settings',
  imports: [HlmButtonImports, NgIcon, NewStatusPopover, EditStatusPopover, DeleteStatusAlertDialog],
  templateUrl: './status-settings.html',
  styleUrl: './status-settings.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class StatusSettings {
  private statusQueryService = inject(StatusQuery);
  private statusTypeQueryService = inject(StatusTypeQuery);
  
  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  readonly statusTypeQuery = injectQuery(() => ({
    ...this.statusTypeQueryService.get(),
  }));
  readonly statustypes = this.statusTypeQuery.data;

  readonly statusByType = computed(() => {
    if (this.statusQuery.isPending() || this.statusTypeQuery.isPending()) return null;

    const types = this.statustypes();
    const statuses = this.statuses();

    if (types === undefined || statuses === undefined) return null;

    const statusByType = types.map((t) => {
      const s = statuses.filter((s) => s.statusTypeId === t.id);
      return {
        ...t,
        statuses: s,
      };
    });
    return statusByType;
  });

  readonly statusIdMatching = computed(() => {
    const types = this.statustypes();
    if (!types) return null;

    const backlogId = types.find((t) => t.name.toLocaleLowerCase() === 'backlog')?.id;
    const doneId = types.find((t) => t.name.toLocaleLowerCase() === 'done')?.id;
    const inProgressId = types.find((t) => t.name.toLocaleLowerCase() === 'in progress')?.id;
    const cancelledId = types.find((t) => t.name.toLocaleLowerCase() === 'cancelled')?.id;

    return {
      backlog: backlogId,
      inProgress: inProgressId,
      done: doneId,
      cancelled: cancelledId,
    };
  });

  getIcon(statusTypeId: string) {
    const matching = this.statusIdMatching();
    if (!matching) return lucideCircleDashed;

    switch (statusTypeId) {
      case matching.backlog:
        return statusIconMapping['backlog'];
      case matching.inProgress:
        return statusIconMapping['inProgress'];
      case matching.done:
        return statusIconMapping['done'];
      case matching.cancelled:
        return statusIconMapping['cancelled'];
      default:
        return lucideCircleDashed;
    }
  }
}
