import { Component, inject } from '@angular/core';
import { IssueQuery } from '../../libs/queries';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { RouteParams } from '../../libs/store';
import { IssueTitleInput } from './issue-title-input/issue-title-input';
import { HlmResizableImports } from '@spartan-ng/helm/resizable';
import { storage } from '@signality/core/browser/storage';
import { IssueDescriptionInput } from './issue-description-input/issue-description-input';
import { IssueMutation } from '../../libs/mutations';
import { UpdateIssueRequest } from '../../libs/types';
import { SubIssues } from "./sub-issues/sub-issues";

@Component({
  selector: 'vel-issue',
  imports: [IssueTitleInput, HlmResizableImports, IssueDescriptionInput, SubIssues],
  templateUrl: './issue.html',
  styleUrl: './issue.css',
  host: {
    class: 'block h-full',
  },
})
export class Issue {
  private issueQueryService = inject(IssueQuery);
  private issueMutationService = inject(IssueMutation);
  private routeParams = inject(RouteParams);

  private workspaceId = this.routeParams.workspaceId;
  private issueId = this.routeParams.issueId;

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getIssueById(this.workspaceId()!, this.issueId()!),
    enabled: this.workspaceId() !== null && this.issueId() !== null,
  }));
  readonly issue = this.issueQuery.data;
  readonly panelLayout = storage('velocity:issue-panel-layout', [70, 30]);

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(this.workspaceId()!, this.issueId()!),
  }));

  updateIssue(req: UpdateIssueRequest) {
    this.issueMutation.mutate(req);
  }
}
