import { Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideClock, lucideRepeat } from '@ng-icons/lucide';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { ScrumTask } from '@_shared/types';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { TaskIssueLink } from '../task-issue-link/task-issue-link';
import { taskColorClass } from '../task-colors';
import { describeRepeat } from '../task-repeat';
import { describeTimes } from '../task-times';

/** Someone else's task, inside the dialog. */
@Component({
  selector: 'vel-scrum-task-details',
  imports: [
    Editor,
    HlmDialogImports,
    HlmSkeletonImports,
    LoadError,
    NgIcon,
    TaskIssueLink,
  ],
  templateUrl: './scrum-task-details.html',
  viewProviders: [provideIcons({ lucideCheck, lucideClock, lucideRepeat })],
  host: { class: 'flex min-h-0 flex-col gap-4' },
})
export class ScrumTaskDetails {
  readonly task = input.required<ScrumTask>();

  protected readonly colorClass = computed(() => taskColorClass(this.task()));
  protected readonly times = computed(() => describeTimes(this.task()));
  protected readonly repeats = computed(() => {
    const { series } = this.task();

    return series && describeRepeat(series);
  });
}
