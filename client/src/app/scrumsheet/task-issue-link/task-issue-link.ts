import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ScrumTaskIssue } from '@_shared/types';

@Component({
  selector: 'vel-task-issue-link',
  imports: [RouterLink],
  template: `
    <a
      class="flex min-w-0 items-center gap-2 text-sm"
      [routerLink]="[
        '/workspaces',
        workspaceId(),
        'teams',
        issue().teamId,
        'issues',
        issue().id,
      ]"
    >
      <span class="shrink-0 text-xs text-muted-foreground tabular-nums">{{
        issue().issueKey
      }}</span>
      <span class="truncate">{{ issue().title }}</span>
    </a>
  `,
  host: { class: 'min-w-0 flex-1' },
})
export class TaskIssueLink {
  readonly workspaceId = input.required<string>();
  readonly issue = input.required<ScrumTaskIssue>();
}
