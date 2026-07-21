import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { CommentRepo } from '@core/api/comment-repo';
import { STALE_TIME } from '@core/config';

@Service()
export class CommentQuery {
  private commentRepo = inject(CommentRepo);

  readonly keys = {
    issueComments: (issueId: string) => ['issue', 'comments', issueId],
  };

  getIssueComments(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.issueComments(issueId),
      queryFn: () => this.commentRepo.getIssueComments(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }
}
