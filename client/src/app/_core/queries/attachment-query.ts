import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { AttachmentRepo } from '@core/api/attachment-repo';
import { STALE_TIME } from '@core/config';
import { Thread } from '@_shared/types';

@Service()
export class AttachmentQuery {
  private attachmentRepo = inject(AttachmentRepo);

  readonly keys = {
    attachments: ({ type, id }: Thread) => [type, 'attachments', id],
  };

  getAttachments(workspaceId: string, thread: Thread) {
    return queryOptions({
      queryKey: this.keys.attachments(thread),
      queryFn: () => this.attachmentRepo.getAttachments(workspaceId, thread),
      staleTime: STALE_TIME,
    });
  }
}
