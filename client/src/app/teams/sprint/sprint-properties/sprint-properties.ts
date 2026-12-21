import { Component, computed, inject, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { SprintQuery } from '@core/queries';
import { Sprint, UpdateSprintRequest } from '@_shared/types';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';
import { DeleteSprintAlertDialog } from '../delete-sprint-alert-dialog/delete-sprint-alert-dialog';
import { SprintCapacityInput } from '../sprint-capacity-input/sprint-capacity-input';

@Component({
  selector: 'vel-sprint-properties',
  imports: [
    DatePipe,
    HlmProgressImports,
    DateSelection,
    SprintStatusSelection,
    DeleteSprintAlertDialog,
    SprintCapacityInput,
  ],
  templateUrl: './sprint-properties.html',
  styleUrl: './sprint-properties.css',
})
export class SprintProperties {
  private readonly sprintQueryService = inject(SprintQuery);

  readonly sprint = input.required<Sprint>();
  readonly canManage = input(false);

  readonly changed = output<UpdateSprintRequest>();
  readonly deleted = output<void>();

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  // The server's count, so that it matches the sprints table.
  private readonly progressQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprintsWithProgress(
      this.workspaceId() ?? '',
      this.sprint().teamId,
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  protected readonly progress = computed(() =>
    this.progressQuery.data()?.find((sprint) => sprint.id === this.sprint().id),
  );

  protected changeStatus(sprintStatusId: string) {
    // The picker also reports the status it starts with.
    const current = this.sprint().sprintStatusId;
    if (!this.canManage() || !current || current === sprintStatusId) return;

    this.changed.emit({ sprintStatusId });
  }
}
