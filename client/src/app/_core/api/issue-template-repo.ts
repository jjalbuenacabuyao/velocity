import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { IssueTemplate, SaveIssueTemplateRequest } from '@_shared/types';

@Service()
export class IssueTemplateRepo {
  private readonly http = inject(HttpClient);

  getIssueTemplates(workspaceId: string) {
    return lastValueFrom(
      this.http.get<IssueTemplate[]>(
        `/api/workspaces/${workspaceId}/issue-templates`,
      ),
    );
  }

  createIssueTemplate(workspaceId: string, req: SaveIssueTemplateRequest) {
    return lastValueFrom(
      this.http.post<IssueTemplate>(
        `/api/workspaces/${workspaceId}/issue-templates`,
        req,
      ),
    );
  }

  updateIssueTemplate(
    workspaceId: string,
    templateId: string,
    req: SaveIssueTemplateRequest,
  ) {
    return lastValueFrom(
      this.http.patch<IssueTemplate>(
        `/api/workspaces/${workspaceId}/issue-templates/${templateId}`,
        req,
      ),
    );
  }

  deleteIssueTemplate(workspaceId: string, templateId: string) {
    return lastValueFrom(
      this.http.delete<void>(
        `/api/workspaces/${workspaceId}/issue-templates/${templateId}`,
      ),
    );
  }
}
