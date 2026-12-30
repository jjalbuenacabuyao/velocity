import {
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { SprintQuery } from '@core/queries';
import {
  Sprint,
  SprintStatusChange,
  UpdateSprintRequest,
} from '@_shared/types';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';
import { DeleteSprintAlertDialog } from '../delete-sprint-alert-dialog/delete-sprint-alert-dialog';
import { injectAsksFirst } from '../asks-first';
import { SprintCapacityInput } from '../sprint-capacity-input/sprint-capacity-input';
import { ShortDatePipe } from '@_shared/pipes';

@Component({
  selector: 'vel-sprint-properties',
  imports: [
    ShortDatePipe,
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
  readonly ownIssuesOnly = input(false);
  readonly changing = model<SprintStatusChange | null>(null);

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

  private readonly asksFirst = injectAsksFirst();

  // The picked status until its dialog is answered.
  protected readonly shownStatusId = computed(
    () => this.changing()?.statusId ?? this.sprint().sprintStatusId,
  );

  protected changeStatus(sprintStatusId: string) {
    // The picker also reports the status it starts with.
    if (!this.canManage() || this.shownStatusId() === sprintStatusId) return;

    if (this.asksFirst(this.sprint(), sprintStatusId)) {
      this.changing.set({
        sprintId: this.sprint().id,
        statusId: sprintStatusId,
      });
      return;
    }

    this.changed.emit({ sprintStatusId });
  }
}
