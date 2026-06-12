import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { IssueQuery, StatusQuery } from '../../../libs/queries';
import { ActivatedRoute } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideLayers2, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Issue } from '../../../libs/types';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';

@Component({
  selector: 'vel-status-group-accordion',
  imports: [AccordionGroup, AccordionTrigger, AccordionPanel, AccordionContent, NgIcon, HlmButtonImports, HlmEmptyImports],
  templateUrl: './status-group-accordion.html',
  styleUrl: './status-group-accordion.css',
  viewProviders: [provideIcons({ lucideChevronRight, lucidePlus, lucideLayers2 })]
})
export class StatusGroupAccordion {
  private activatedRoute = inject(ActivatedRoute);
  private statusQueryService = inject(StatusQuery);
  private issueQueryService = inject(IssueQuery);

  private readonly routeParamMap = toSignal(this.activatedRoute.paramMap, {
    initialValue: this.activatedRoute.snapshot.paramMap,
  });
  private readonly workspaceId = computed(() => this.routeParamMap().get('workspaceId'));
  private readonly teamId = computed(() => this.routeParamMap().get('teamId'));

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null
  }));
  readonly statuses = this.statusQuery.data;

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(this.workspaceId() ?? '', this.teamId() ?? ''),
    enabled: this.workspaceId() !== null && this.teamId() !== null
  }));
  readonly teamIssues = this.issueQuery.data;

  readonly groupedIssuesByStatus = computed(() => {
    if (this.statusQuery.isLoading() || this.issueQuery.isLoading()) return;

    const statuses = this.statuses();
    const issues = this.teamIssues();
    if (!statuses || !issues) return;

    const groupedIssues = statuses.reduce<Record<string, Issue[]>>((groups, status) => {
      groups[status.id] = [];
      return groups;
    }, {});

    for (const issue of issues) {
      groupedIssues[issue.statusId] ??= [];
      groupedIssues[issue.statusId].push(issue);
    }

    return groupedIssues;
  });

  getStatusIssues(statusId: string) {
    if (!this.groupedIssuesByStatus()) return []
    return this.groupedIssuesByStatus()![statusId]
  }
}
