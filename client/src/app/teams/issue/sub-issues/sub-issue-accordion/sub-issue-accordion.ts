import { Component, computed, input, signal } from '@angular/core';
import {
  AccordionContent,
  AccordionGroup,
  AccordionPanel,
  AccordionTrigger,
} from '@angular/aria/accordion';
import { NewSubIssuePopover } from '../new-sub-issue-popover/new-sub-issue-popover';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { Issue } from '@_shared/types';
import { IssueBulkBar } from '../../../team-issues/issue-bulk-bar/issue-bulk-bar';
import { injectIssueSelection } from '../../../team-issues/issue-selection';
import { SubIssueRow } from '../sub-issue-row/sub-issue-row';

@Component({
  selector: 'vel-sub-issue-accordion',
  imports: [
    AccordionGroup,
    AccordionTrigger,
    AccordionPanel,
    AccordionContent,
    IssueBulkBar,
    NewSubIssuePopover,
    NgIcon,
    SubIssueRow,
  ],
  templateUrl: './sub-issue-accordion.html',
  styleUrl: './sub-issue-accordion.css',
  viewProviders: [provideIcons({ lucideChevronRight })],
  host: { class: 'block', '(keydown.escape)': 'clearOnEscape($event)' },
})
export class SubIssueAccordion {
  readonly parent = input.required<Issue>();
  readonly subIssues = input.required<Issue[]>();

  protected readonly expanded = signal(true);

  protected readonly rows = computed(() =>
    this.subIssues().map((issue) => ({
      kind: 'issue' as const,
      key: issue.id,
      issue,
    })),
  );

  protected readonly selection = injectIssueSelection(
    computed(() => (this.expanded() ? this.rows() : [])),
    computed(() => this.parent().id),
  );

  protected clearOnEscape(event: Event) {
    if (!this.selection.isSelecting()) return;

    // The drawer around it would otherwise close on the same Escape.
    event.stopPropagation();
    this.selection.clear();
  }
}
