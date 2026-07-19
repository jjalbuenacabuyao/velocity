import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { SprintMutation } from '../../../libs/mutations';
import { Sprint } from '../../../libs/types';
import { SprintStatusSelection } from '../../../libs/ui/sprint-status-selection/sprint-status-selection';

@Component({
  selector: 'vel-sprint-status-cell',
  imports: [SprintStatusSelection],
  template: `
    <span
      class="contents"
      [class.pointer-events-none]="readonly()"
    >
      <vel-sprint-status-selection
        [iconOnly]="true"
        [sprintStatusId]="sprint().sprintStatusId"
        (sprintStatusIdChanged)="onSprintStatusIdChanged($event)"
      />
    </span>
  `,
  // Sits inside the sprint group's accordion-trigger <h3> so it can be
  // positioned right after the chevron; block bubbling so interacting with
  // the status combobox doesn't also toggle the accordion.
  host: {
    '(click)': '$event.stopPropagation()',
    '(keydown)': '$event.stopPropagation()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SprintStatusCell {
  private readonly sprintMutationService = inject(SprintMutation);

  readonly sprint = input.required<Sprint>();
  readonly readonly = input(false);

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
    // The selection emits the current status on load; only persist real changes.
    if (this.sprint().sprintStatusId === sprintStatusId) return;

    this.mutation.mutate({ sprintStatusId });
  }
}
