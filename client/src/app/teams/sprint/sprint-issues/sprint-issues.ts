import { Component, computed, inject, input } from '@angular/core';
import {
  AccordionContent,
  AccordionGroup,
  AccordionPanel,
  AccordionTrigger,
} from '@angular/aria/accordion';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueQuery } from '@core/queries';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { IssueRow } from '../../team-issues/issue-row/issue-row';
import { IssueListFieldConfig } from '../../team-issues/team-issues-view-settings/issue-view-settings';

@Component({
  selector: 'vel-sprint-issues',
  imports: [
    AccordionContent,
    AccordionGroup,
    AccordionPanel,
    AccordionTrigger,
    RouterLink,
    NgIcon,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    IssueRow,
    NewIssueDialog,
  ],
  viewProviders: [provideIcons({ lucideChevronRight, lucidePlus })],
  templateUrl: './sprint-issues.html',
  styleUrl: './sprint-issues.css',
})
export class SprintIssues {
  private readonly issueQueryService = inject(IssueQuery);

  readonly sprintId = input.required<string>();
  readonly ownIssuesOnly = input(false);
  readonly canPlan = input(false);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  protected readonly planningLink = computed(() => [
    '/workspaces',
    this.workspaceId(),
    'teams',
    this.routeParams().teamId,
    'sprint-planning',
  ]);

  protected readonly issuesQuery = injectQuery(() => ({
    ...this.issueQueryService.getSprintIssues(
      this.workspaceId() ?? '',
      this.sprintId(),
    ),
    enabled: this.workspaceId() !== undefined,
  }));

  protected readonly listFields: IssueListFieldConfig[] = [
    { id: 'dueDate', visible: true },
    { id: 'assignee', visible: true },
  ];

  protected readonly skeletonRows = [0, 1];
}
