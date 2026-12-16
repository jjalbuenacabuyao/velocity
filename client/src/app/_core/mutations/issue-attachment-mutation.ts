import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query-experimental';
import { IssueAttachmentRepo } from '@core/api/issue-attachment-repo';
import { IssueAttachmentQuery } from '@core/queries';
import { CreateIssueAttachmentsRequest, IssueAttachment } from '@_shared/types';

@Service()
export class IssueAttachmentMutation {
  private issueAttachmentRepo = inject(IssueAttachmentRepo);
  private issueAttachmentQuery = inject(IssueAttachmentQuery);

  readonly keys = {
    create: (issueId: string) => ['issue-attachment', 'create', issueId],
    delete: (attachmentId: string) => [
      'issue-attachment',
      'delete',
      attachmentId,
    ],
  };

  create(workspaceId: string, issueId: string) {
    return mutationOptions({
      mutationKey: this.keys.create(issueId),
      mutationFn: (req: CreateIssueAttachmentsRequest) =>
        this.issueAttachmentRepo.createIssueAttachments(
          workspaceId,
          issueId,
          req,
        ),
      onSuccess: (data, vars, onMutationResult, context) => {
        const key = this.issueAttachmentQuery.keys.issueAttachments(issueId);

        context.client.setQueryData(key, (old?: IssueAttachment[]) => {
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
          queryKey: this.issueAttachmentQuery.keys.issueAttachments(issueId),
        });
      },
    });
  }

  delete(workspaceId: string, issueId: string, attachmentId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(attachmentId),
      mutationFn: () =>
        this.issueAttachmentRepo.deleteIssueAttachment(
          workspaceId,
          issueId,
          attachmentId,
        ),
      onMutate: (vars, context) => {
        const key = this.issueAttachmentQuery.keys.issueAttachments(issueId);
        const prev = context.client.getQueryData(key);

        context.client.setQueryData(key, (old?: IssueAttachment[]) =>
          old?.filter((attachment) => attachment.id !== attachmentId),
        );

        return { prev };
      },
      onError: (error, vars, onMutationResult, context) => {
        context.client.setQueryData(
          this.issueAttachmentQuery.keys.issueAttachments(issueId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutationResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.issueAttachmentQuery.keys.issueAttachments(issueId),
        });
      },
    });
  }
}
