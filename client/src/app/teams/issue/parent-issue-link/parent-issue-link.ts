import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAccountTreeOutline } from '@ng-icons/material-icons/outline';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { IssueQuery } from '@core/queries';
import { Issue } from '@_shared/types';

@Component({
  selector: 'vel-parent-issue-link',
  imports: [RouterLink, NgIcon, HlmSkeletonImports],
  templateUrl: './parent-issue-link.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ matAccountTreeOutline })],
})
export class ParentIssueLink {
  readonly issue = input.required<Issue>();

  private readonly issueQueryService = inject(IssueQuery);

  protected readonly parentIssueId = computed(() => this.issue().parentIssueId);

  private readonly parentQuery = injectQuery(() => ({
    ...this.issueQueryService.getIssueById(
      this.issue().workspaceId,
      this.parentIssueId() ?? '',
    ),
    enabled: this.parentIssueId() !== null,
  }));

  protected readonly parent = computed(() => this.parentQuery.data());

  protected readonly parentRoute = computed(() => {
    const parent = this.parent();
    if (!parent) {
      return null;
    }

    return [
      '/workspaces',
      parent.workspaceId,
      'teams',
      parent.teamId,
      'issues',
      parent.id,
    ];
  });
}
