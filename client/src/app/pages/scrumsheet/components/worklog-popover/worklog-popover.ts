import { Component, inject } from '@angular/core';
import { WORKLOG_POPOVER_CLOSE, WORKLOG_POPOVER_DATA } from '../../injection-tokens';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DatePipe } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vel-worklog-popover',
  imports: [MatButtonModule, MatIconModule, DatePipe, MatTooltipModule],
  templateUrl: './worklog-popover.html',
  styleUrl: './worklog-popover.css',
})
export class WorklogPopover {
  readonly event = inject(WORKLOG_POPOVER_DATA);
  readonly close = inject(WORKLOG_POPOVER_CLOSE);
}
