import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreateAttachmentsRequest,
  ThreadAttachment,
  Thread,
} from '@_shared/types';
import { threadUrl } from './thread-url';

@Service()
export class AttachmentRepo {
  private http = inject(HttpClient);

  getAttachments(workspaceId: string, thread: Thread) {
    return lastValueFrom(
      this.http.get<ThreadAttachment[]>(
        `${threadUrl(workspaceId, thread)}/attachments`,
      ),
    );
  }

  createAttachments(
    workspaceId: string,
    thread: Thread,
    req: CreateAttachmentsRequest,
  ) {
    return lastValueFrom(
      this.http.post<ThreadAttachment[]>(
        `${threadUrl(workspaceId, thread)}/attachments`,
        req,
      ),
    );
  }

  deleteAttachment(workspaceId: string, thread: Thread, attachmentId: string) {
    return lastValueFrom(
      this.http.delete<void>(
        `${threadUrl(workspaceId, thread)}/attachments/${attachmentId}`,
      ),
    );
  }
}
