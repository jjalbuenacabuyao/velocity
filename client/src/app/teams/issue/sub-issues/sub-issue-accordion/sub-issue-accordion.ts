import { Component, computed, input } from '@angular/core';
import {
  AccordionContent,
  AccordionGroup,
  AccordionPanel,
  AccordionTrigger,
} from '@angular/aria/accordion';
import { NewSubIssuePopover } from '../new-sub-issue-popover/new-sub-issue-popover';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { Issue } from '../../../../libs/types';
import { RouterLink } from '@angular/router';
import { params } from '@signality/core';

@Component({
  selector: 'vel-sub-issue-accordion',
  imports: [
    AccordionGroup,
    AccordionTrigger,
    AccordionPanel,
    AccordionContent,
    NewSubIssuePopover,
    NgIcon,
    RouterLink,
  ],
  templateUrl: './sub-issue-accordion.html',
  styleUrl: './sub-issue-accordion.css',
  viewProviders: [provideIcons({ lucideChevronRight })],
})
export class SubIssueAccordion {
  readonly subIssues = input.required<Issue[]>();

  private routeParams = params<{ workspaceId: string; teamId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly teamId = computed(() => this.routeParams().teamId);
}
