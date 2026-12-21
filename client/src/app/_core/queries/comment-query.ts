import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { CommentRepo } from '@core/api/comment-repo';
import { STALE_TIME } from '@core/config';
import { Thread } from '@_shared/types';

@Service()
export class CommentQuery {
  private commentRepo = inject(CommentRepo);

  readonly keys = {
    comments: ({ type, id }: Thread) => [type, 'comments', id],
  };

  getComments(workspaceId: string, thread: Thread) {
    return queryOptions({
      queryKey: this.keys.comments(thread),
      queryFn: () => this.commentRepo.getComments(workspaceId, thread),
      staleTime: STALE_TIME,
    });
  }
}
