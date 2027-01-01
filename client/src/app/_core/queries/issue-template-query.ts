import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { IssueTemplateRepo } from '@core/api/issue-template-repo';
import { STALE_TIME } from '@core/config';

@Service()
export class IssueTemplateQuery {
  private readonly issueTemplateRepo = inject(IssueTemplateRepo);

  readonly keys = {
    issueTemplates: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'issue-templates',
    ],
  };

  getIssueTemplates(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.issueTemplates(workspaceId),
      queryFn: () => this.issueTemplateRepo.getIssueTemplates(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
