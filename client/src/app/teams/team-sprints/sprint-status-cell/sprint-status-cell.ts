import { Component, computed, inject, input, model } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { SprintMutation } from '@core/mutations';
import { Sprint, SprintStatusChange } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { injectAsksFirst } from '../../sprint/asks-first';
import { toast } from '@spartan-ng/brain/sonner';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';

@Component({
  selector: 'vel-sprint-status-cell',
  imports: [SprintStatusSelection],
  template: `
    <vel-sprint-status-selection
      align="start"
      [plain]="true"
      [readonly]="readonly()"
      [sprintStatusId]="shownStatusId()"
      (sprintStatusIdChanged)="onSprintStatusIdChanged($event)"
    />
  `,
  host: {
    '(click)': '$event.stopPropagation()',
    '(keydown)': '$event.stopPropagation()',
  },
})
export class SprintStatusCell {
  private readonly sprintMutationService = inject(SprintMutation);

  readonly sprint = input.required<Sprint>();
  readonly readonly = input(false);
  readonly changing = model<SprintStatusChange | null>(null);

  private readonly asksFirst = injectAsksFirst();

  // The picked status until its dialog is answered.
  protected readonly shownStatusId = computed(() => {
    const change = this.changing();

    return change?.sprintId === this.sprint().id
      ? change.statusId
      : this.sprint().sprintStatusId;
  });

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId() ?? '',
      this.sprint().teamId,
      this.sprint().id,
    ),
  }));

  onSprintStatusIdChanged(sprintStatusId: string) {
    if (this.readonly()) return;
    if (this.shownStatusId() === sprintStatusId) return;

    if (this.asksFirst(this.sprint(), sprintStatusId)) {
      this.changing.set({
        sprintId: this.sprint().id,
        statusId: sprintStatusId,
      });
      return;
    }

    this.mutation.mutate(
      { sprintStatusId },
      { onError: (error) => toast.error(apiErrorMessage(error)) },
    );
  }
}
