import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  WORKLOG_POPOVER_CAN_MANAGE,
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_DATA,
  WORKLOG_POPOVER_DUPLICATE,
  WORKLOG_POPOVER_EDIT,
} from '@_shared/worklog/injection-tokens';
import { WorklogPopoverMutations } from './_data/worklog-popover-mutations';
import { getDurationBetween } from '@_shared/time-utils';

@Component({
  selector: 'vel-worklog-popover',
  imports: [MatButtonModule, MatIconModule, DatePipe, MatTooltipModule],
  templateUrl: './worklog-popover.html',
  styleUrl: './worklog-popover.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorklogPopover {
  readonly event = inject(WORKLOG_POPOVER_DATA);
  readonly close = inject(WORKLOG_POPOVER_CLOSE);
  readonly editWorklog = inject(WORKLOG_POPOVER_EDIT, { optional: true });
  readonly duplicateWorklog = inject(WORKLOG_POPOVER_DUPLICATE, { optional: true });
  readonly canManage = inject(WORKLOG_POPOVER_CAN_MANAGE, { optional: true }) ?? true;
  private readonly mutations = inject(WorklogPopoverMutations);

  protected duration = getDurationBetween(new Date(this.event.start!), new Date(this.event.end!), {
    decimalHours: true,
  });

  readonly mutation = this.mutations.deleteWorklogMutation(() => this.close({ action: 'save' }));

  deleteWorkLog() {
    const id = this.event.extendedProps['id'];
    if (!id) return;

    this.mutation.mutate(id);
  }
}
