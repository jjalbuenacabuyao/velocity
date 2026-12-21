import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateIssueAttachmentsRequest, IssueAttachment } from '@_shared/types';

@Service()
export class IssueAttachmentRepo {
  private http = inject(HttpClient);

  getIssueAttachments(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<IssueAttachment[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/attachments`,
      ),
    );
  }

  createIssueAttachments(
    workspaceId: string,
    issueId: string,
    req: CreateIssueAttachmentsRequest,
  ) {
    return lastValueFrom(
      this.http.post<IssueAttachment[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/attachments`,
        req,
      ),
    );
  }

  deleteIssueAttachment(
    workspaceId: string,
    issueId: string,
    attachmentId: string,
  ) {
    return lastValueFrom(
      this.http.delete<void>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/attachments/${attachmentId}`,
      ),
    );
  }
}
