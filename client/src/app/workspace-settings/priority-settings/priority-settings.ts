import { Component, inject } from '@angular/core';
import { PriorityLevelQuery } from '../../libs/queries';
import { RouteParams } from '../../libs/store';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { EditPriorityPopover } from '../edit-priority-popover/edit-priority-popover';
import { DeletePriorityAlertDialog } from '../delete-priority-alert-dialog/delete-priority-alert-dialog';
import { NewPriorityPopover } from '../new-priority-popover/new-priority-popover';

@Component({
  selector: 'vel-priority-settings',
  imports: [EditPriorityPopover, DeletePriorityAlertDialog, NewPriorityPopover],
  templateUrl: './priority-settings.html',
  styleUrl: './priority-settings.css',
})
export class PrioritySettings {
  private priorityQueryService = inject(PriorityLevelQuery);
  private routeParams = inject(RouteParams);

  private readonly workspaceId = this.routeParams.workspaceId;

  readonly priorityQuery = injectQuery(() => ({
    ...this.priorityQueryService.getWorkspacePriorityLevels(this.workspaceId()!),
    enabled: this.workspaceId() !== null,
  }));
  readonly priorityLevels = this.priorityQuery.data;
}
