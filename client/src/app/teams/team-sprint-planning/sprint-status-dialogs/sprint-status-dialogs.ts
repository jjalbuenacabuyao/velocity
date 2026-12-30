import {
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { SprintStatusQuery } from '@core/queries';
import { Sprint, SprintStatusChange, SprintStatusType } from '@_shared/types';
import { compareOrder, sprintStageOf } from '@_shared/utils';
import { FinishSprintDialog } from '../finish-sprint-dialog/finish-sprint-dialog';
import { StartSprintDialog } from '../start-sprint-dialog/start-sprint-dialog';

/** Asks before a picked status starts or finishes a sprint, then saves it. */
@Component({
  selector: 'vel-sprint-status-dialogs',
  imports: [FinishSprintDialog, StartSprintDialog],
  template: `
    <vel-start-sprint-dialog
      [workspaceId]="workspaceId()"
      [teamId]="teamId()"
      [change]="starting()"
      (closed)="change.set(null)"
      (finishOther)="finishOther($event)"
    />
    <vel-finish-sprint-dialog
      [workspaceId]="workspaceId()"
      [teamId]="teamId()"
      [change]="finishing()"
      [suggestedSprintId]="isMakingWay() ? change()!.sprintId : null"
      (changeChange)="onFinishClosed()"
      (finished)="onFinished($event)"
    />
  `,
})
export class SprintStatusDialogs {
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  readonly change = model<SprintStatusChange | null>(null);

  /** Emits the sprint that took the unfinished issues, if one did. */
  readonly finished = output<string | null>();

  private readonly statusesQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId(),
    ),
  }));

  // The active sprint, while it is finished to make way for the one to start.
  private readonly makingWay = signal<SprintStatusChange | null>(null);
  protected readonly isMakingWay = computed(
    () => this.makingWay() !== null && this.change() !== null,
  );

  private readonly stage = computed(() =>
    sprintStageOf(this.statusesQuery.data() ?? [], this.change()?.statusId),
  );
  protected readonly starting = computed(() =>
    this.stage() === SprintStatusType.Active && !this.makingWay()
      ? this.change()
      : null,
  );
  protected readonly finishing = computed(
    () =>
      this.makingWay() ??
      (this.stage() === SprintStatusType.Done ? this.change() : null),
  );

  protected finishOther(sprint: Sprint) {
    const [done] = (this.statusesQuery.data() ?? [])
      .filter(
        ({ sprintStatusType }) => sprintStatusType === SprintStatusType.Done,
      )
      .sort((a, b) => compareOrder(a.order, b.order));

    if (done) this.makingWay.set({ sprintId: sprint.id, statusId: done.id });
  }

  protected onFinishClosed() {
    if (this.makingWay()) this.makingWay.set(null);
    else this.change.set(null);
  }

  protected onFinished(movedTo: string | null) {
    if (!this.change()) this.finished.emit(movedTo);
  }
}
