import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query';
import { CommentRepo } from '@core/api/comment-repo';
import { CommentQuery } from '@core/queries';
import {
  Comment,
  CreateCommentRequest,
  Thread,
  UpdateCommentRequest,
} from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { toast } from '@spartan-ng/brain/sonner';

@Service()
export class CommentMutation {
  private commentRepo = inject(CommentRepo);
  private commentQuery = inject(CommentQuery);

  readonly keys = {
    create: (threadId: string) => ['comment', 'create', threadId],
    update: (commentId: string) => ['comment', 'update', commentId],
    delete: (commentId: string) => ['comment', 'delete', commentId],
  };

  create(workspaceId: string, thread: Thread) {
    return mutationOptions({
      mutationKey: this.keys.create(thread.id),
      mutationFn: (req: CreateCommentRequest) =>
        this.commentRepo.createComment(workspaceId, thread, req),
      onSuccess: (data, vars, onMutationResult, context) => {
        const commentsKey = this.commentQuery.keys.comments(thread);

        context.client.setQueryData(commentsKey, (old?: Comment[]) => {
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
      onError: (error) => {
        toast.error('Couldn’t post the comment', {
          description: apiErrorMessage(error),
        });
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.commentQuery.keys.comments(thread),
        });
      },
    });
  }

  update(workspaceId: string, thread: Thread, commentId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(commentId),
      mutationFn: (req: UpdateCommentRequest) =>
        this.commentRepo.updateComment(workspaceId, thread, commentId, req),
      onMutate: (vars, context) => {
        const commentsKey = this.commentQuery.keys.comments(thread);
        const prev = context.client.getQueryData(commentsKey);

        context.client.setQueryData(commentsKey, (old?: Comment[]) =>
          old?.map((comment) => this.patchComment(comment, commentId, vars)),
        );

        return { prev };
      },
      onError: (error, vars, onMutationResult, context) => {
        toast.error('Couldn’t save the comment', {
          description: apiErrorMessage(error),
        });
        context.client.setQueryData(
          this.commentQuery.keys.comments(thread),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.commentQuery.keys.comments(thread),
        });
      },
    });
  }

  delete(workspaceId: string, thread: Thread, commentId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(commentId),
      mutationFn: () =>
        this.commentRepo.deleteComment(workspaceId, thread, commentId),
      onMutate: (vars, context) => {
        const commentsKey = this.commentQuery.keys.comments(thread);
        const prev = context.client.getQueryData(commentsKey);

        context.client.setQueryData(commentsKey, (old?: Comment[]) =>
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
        toast.error('Couldn’t delete the comment', {
          description: apiErrorMessage(error),
        });
        context.client.setQueryData(
          this.commentQuery.keys.comments(thread),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.commentQuery.keys.comments(thread),
        });
      },
    });
  }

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
