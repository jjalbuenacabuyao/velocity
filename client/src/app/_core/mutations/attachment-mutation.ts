import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query';
import { AttachmentRepo } from '@core/api/attachment-repo';
import { AttachmentQuery } from '@core/queries';
import {
  CreateAttachmentsRequest,
  Thread,
  ThreadAttachment,
} from '@_shared/types';

@Service()
export class AttachmentMutation {
  private attachmentRepo = inject(AttachmentRepo);
  private attachmentQuery = inject(AttachmentQuery);

  readonly keys = {
    create: (threadId: string) => ['attachment', 'create', threadId],
    delete: (attachmentId: string) => ['attachment', 'delete', attachmentId],
  };

  create(workspaceId: string, thread: Thread) {
    return mutationOptions({
      mutationKey: this.keys.create(thread.id),
      mutationFn: (req: CreateAttachmentsRequest) =>
        this.attachmentRepo.createAttachments(workspaceId, thread, req),
      onSuccess: (data, vars, onMutationResult, context) => {
        const key = this.attachmentQuery.keys.attachments(thread);

        context.client.setQueryData(key, (old?: ThreadAttachment[]) => {
          if (!old) return data;

          // A realtime invalidation racing the response can already have
          // refetched these in.
          const known = new Set(old.map((attachment) => attachment.id));
          const added = data.filter((attachment) => !known.has(attachment.id));

          return added.length > 0 ? [...old, ...added] : old;
        });
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.attachmentQuery.keys.attachments(thread),
        });
      },
    });
  }

  delete(workspaceId: string, thread: Thread, attachmentId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(attachmentId),
      mutationFn: () =>
        this.attachmentRepo.deleteAttachment(workspaceId, thread, attachmentId),
      onMutate: (vars, context) => {
        const key = this.attachmentQuery.keys.attachments(thread);
        const prev = context.client.getQueryData(key);

        context.client.setQueryData(key, (old?: ThreadAttachment[]) =>
          old?.filter((attachment) => attachment.id !== attachmentId),
        );

        return { prev };
      },
      onError: (error, vars, onMutationResult, context) => {
        context.client.setQueryData(
          this.attachmentQuery.keys.attachments(thread),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.attachmentQuery.keys.attachments(thread),
        });
      },
    });
  }
}
