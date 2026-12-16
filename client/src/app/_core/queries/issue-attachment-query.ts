import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { IssueAttachmentRepo } from '@core/api/issue-attachment-repo';
import { STALE_TIME } from '@core/config';

@Service()
export class IssueAttachmentQuery {
  private issueAttachmentRepo = inject(IssueAttachmentRepo);

  readonly keys = {
    issueAttachments: (issueId: string) => ['issue', 'attachments', issueId],
  };

  getIssueAttachments(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.issueAttachments(issueId),
      queryFn: () =>
        this.issueAttachmentRepo.getIssueAttachments(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }
}
