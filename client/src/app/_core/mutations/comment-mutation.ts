import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query-experimental';
import { CommentRepo } from '@core/api/comment-repo';
import { CommentQuery } from '@core/queries';
import { Comment, CreateCommentRequest, UpdateCommentRequest } from '@_shared/types';

@Service()
export class CommentMutation {
  private commentRepo = inject(CommentRepo);
  private commentQuery = inject(CommentQuery);

  readonly keys = {
    create: (issueId: string) => ['comment', 'create', issueId],
    update: (commentId: string) => ['comment', 'update', commentId],
    delete: (commentId: string) => ['comment', 'delete', commentId],
  };

  create(workspaceId: string, issueId: string) {
    return mutationOptions({
      mutationKey: this.keys.create(issueId),
      mutationFn: (req: CreateCommentRequest) =>
        this.commentRepo.createComment(workspaceId, issueId, req),
      onSuccess: (data, vars, onMutationResult, context) => {
        const issueCommentsKey = this.commentQuery.keys.issueComments(issueId);

        context.client.setQueryData(issueCommentsKey, (old?: Comment[]) => {
          if (!old) return vars.parentCommentId ? old : [data];

          if (this.containsComment(old, data.id)) return old;

          if (vars.parentCommentId) {
            return old.map((comment) =>
              comment.id === vars.parentCommentId
                ? { ...comment, replies: [...comment.replies, data] }
                : comment,
            );
          }

          return [data, ...old];
        });
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.commentQuery.keys.issueComments(issueId),
        });
      },
    });
  }

  update(workspaceId: string, issueId: string, commentId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(commentId),
      mutationFn: (req: UpdateCommentRequest) =>
        this.commentRepo.updateComment(workspaceId, issueId, commentId, req),
      onMutate: (vars, context) => {
        const issueCommentsKey = this.commentQuery.keys.issueComments(issueId);
        const prev = context.client.getQueryData(issueCommentsKey);

        context.client.setQueryData(issueCommentsKey, (old?: Comment[]) =>
          old?.map((comment) => this.patchComment(comment, commentId, vars)),
        );

        return { prev };
      },
      onError: (error, vars, onMutationResult, context) => {
        context.client.setQueryData(
          this.commentQuery.keys.issueComments(issueId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.commentQuery.keys.issueComments(issueId),
        });
      },
    });
  }

  delete(workspaceId: string, issueId: string, commentId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(commentId),
      mutationFn: () =>
        this.commentRepo.deleteComment(workspaceId, issueId, commentId),
      onMutate: (vars, context) => {
        const issueCommentsKey = this.commentQuery.keys.issueComments(issueId);
        const prev = context.client.getQueryData(issueCommentsKey);

        context.client.setQueryData(issueCommentsKey, (old?: Comment[]) =>
          old
            ?.filter((comment) => comment.id !== commentId)
            .map((comment) => ({
              ...comment,
              replies: comment.replies.filter(
                (reply) => reply.id !== commentId,
              ),
            })),
        );

        return { prev };
      },
      onError: (error, vars, onMutationResult, context) => {
        context.client.setQueryData(
          this.commentQuery.keys.issueComments(issueId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.commentQuery.keys.issueComments(issueId),
        });
      },
    });
  }

  // Only the text is patched optimistically: the request carries attachment
  // *inputs*, which lack the server-side fields the list renders, so the
  // refetch in onSettled is what brings the new set in.
  private patchComment(
    comment: Comment,
    commentId: string,
    req: UpdateCommentRequest,
  ): Comment {
    const patch = { content: req.content };

    if (comment.id === commentId) {
      return { ...comment, ...patch };
    }

    if (comment.replies.some((reply) => reply.id === commentId)) {
      return {
        ...comment,
        replies: comment.replies.map((reply) =>
          reply.id === commentId ? { ...reply, ...patch } : reply,
        ),
      };
    }

    return comment;
  }

  private containsComment(comments: Comment[], commentId: string): boolean {
    return comments.some(
      (comment) =>
        comment.id === commentId ||
        comment.replies.some((reply) => reply.id === commentId),
    );
  }
}
