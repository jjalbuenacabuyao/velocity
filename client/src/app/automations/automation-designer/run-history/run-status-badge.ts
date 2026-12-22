import { Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleCheck,
  lucideCircleMinus,
  lucideCircleX,
} from '@ng-icons/lucide';
import { RunStatus } from '@_shared/types';

@Component({
  selector: 'vel-run-status-badge',
  imports: [NgIcon],
  providers: [
    provideIcons({ lucideCircleCheck, lucideCircleMinus, lucideCircleX }),
  ],
  template: `
    @let current = status();
    @switch (current) {
      @case ('succeeded') {
        <span
          class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          <ng-icon name="lucideCircleCheck" />
          Succeeded
        </span>
      }
      @case ('failed') {
        <span
          class="bg-destructive/10 text-destructive inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
        >
          <ng-icon name="lucideCircleX" />
          Failed
        </span>
      }
      @case ('skipped') {
        <span
          class="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
        >
          <ng-icon name="lucideCircleMinus" />
          Skipped
        </span>
      }
      @default never;
    }
  `,
})
export class RunStatusBadge {
  readonly status = input.required<RunStatus>();
}
