import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Comment, CreateCommentRequest, UpdateCommentRequest } from '@_shared/types';

@Service()
export class CommentRepo {
  private http = inject(HttpClient);

  getIssueComments(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Comment[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/comments`,
      ),
    );
  }

  createComment(
    workspaceId: string,
    issueId: string,
    req: CreateCommentRequest,
  ) {
    return lastValueFrom(
      this.http.post<Comment>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/comments`,
        req,
      ),
    );
  }

  updateComment(
    workspaceId: string,
    issueId: string,
    commentId: string,
    req: UpdateCommentRequest,
  ) {
    return lastValueFrom(
      this.http.patch<Comment>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/comments/${commentId}`,
        req,
      ),
    );
  }

  deleteComment(workspaceId: string, issueId: string, commentId: string) {
    return lastValueFrom(
      this.http.delete<void>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/comments/${commentId}`,
      ),
    );
  }
}
