import { Component, computed, inject } from '@angular/core';
import { IssueQuery } from '../../libs/queries';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { IssueTitleInput } from './issue-title-input/issue-title-input';
import { HlmResizableImports } from '@spartan-ng/helm/resizable';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { storage } from '@signality/core/browser/storage';
import { IssueDescriptionInput } from './issue-description-input/issue-description-input';
import { IssueMutation } from '../../libs/mutations';
import { UpdateIssueRequest } from '../../libs/types';
import { SubIssues } from './sub-issues/sub-issues';
import { IssueActivityFeed } from './issue-activity-feed/issue-activity-feed';
import { IssueProperties } from './issue-properties/issue-properties';
import { params } from '@signality/core';

@Component({
  selector: 'vel-issue',
  imports: [
    IssueTitleInput,
    HlmResizableImports,
    IssueDescriptionInput,
    SubIssues,
    IssueActivityFeed,
    IssueProperties,
    HlmSkeletonImports,
  ],
  templateUrl: './issue.html',
  styleUrl: './issue.css',
  host: {
    class: 'block h-full',
  },
})
export class Issue {
  private issueQueryService = inject(IssueQuery);
  private issueMutationService = inject(IssueMutation);

  private routeParams = params<{ workspaceId: string; issueId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly issueId = computed(() => this.routeParams().issueId);

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getIssueById(
      this.workspaceId()!,
      this.issueId()!,
    ),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));
  readonly issue = this.issueQuery.data;
  readonly panelLayout = storage('velocity:issue-panel-layout', [70, 30]);

  protected readonly skeletonPropertyRows = [0, 1, 2, 3, 4];

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(this.workspaceId()!, this.issueId()!),
  }));

  updateIssue(req: UpdateIssueRequest) {
    this.issueMutation.mutate(req);
  }
}
