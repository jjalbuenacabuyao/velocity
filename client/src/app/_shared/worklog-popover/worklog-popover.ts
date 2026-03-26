import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  WORKLOG_POPOVER_CAN_MANAGE,
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_DATA,
  WORKLOG_POPOVER_EDIT,
} from '../../scrumsheet/injection-tokens';
import { Mutations } from '../../scrumsheet/_data/mutations';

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
  readonly canManage = inject(WORKLOG_POPOVER_CAN_MANAGE, { optional: true }) ?? true;
  private readonly mutations = inject(Mutations);

  readonly mutation = this.mutations.deleteWorklogMutation(() => this.close({ action: 'save' }))

  deleteWorkLog() {
    const id = this.event.extendedProps['id'];
    if (!id) return;

    this.mutation.mutate(id);
  }
}
