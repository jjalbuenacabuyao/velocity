import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  Comment,
  CreateCommentRequest,
  Thread,
  UpdateCommentRequest,
} from '@_shared/types';
import { threadUrl } from './thread-url';

@Service()
export class CommentRepo {
  private http = inject(HttpClient);

  getComments(workspaceId: string, thread: Thread) {
    return lastValueFrom(
      this.http.get<Comment[]>(`${threadUrl(workspaceId, thread)}/comments`),
    );
  }

  createComment(
    workspaceId: string,
    thread: Thread,
    req: CreateCommentRequest,
  ) {
    return lastValueFrom(
      this.http.post<Comment>(
        `${threadUrl(workspaceId, thread)}/comments`,
        req,
      ),
    );
  }

  updateComment(
    workspaceId: string,
    thread: Thread,
    commentId: string,
    req: UpdateCommentRequest,
  ) {
    return lastValueFrom(
      this.http.patch<Comment>(
        `${threadUrl(workspaceId, thread)}/comments/${commentId}`,
        req,
      ),
    );
  }

  deleteComment(workspaceId: string, thread: Thread, commentId: string) {
    return lastValueFrom(
      this.http.delete<void>(
        `${threadUrl(workspaceId, thread)}/comments/${commentId}`,
      ),
    );
  }
}
