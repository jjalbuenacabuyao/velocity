import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreatePageRequest,
  Page,
  PageSummary,
  UpdatePageRequest,
} from '@_shared/types';

/**
 * Reads and writes for both page scopes. Only the list and create endpoints
 * are scope-specific — a page's own routes hang off the workspace, since the
 * row already knows which team (if any) it belongs to.
 */
@Service()
export class PageRepo {
  private http = inject(HttpClient);

  getWorkspacePages(workspaceId: string) {
    return lastValueFrom(
      this.http.get<PageSummary[]>(`/api/workspaces/${workspaceId}/pages`),
    );
  }

  getTeamPages(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<PageSummary[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/pages`,
      ),
    );
  }

  getPageById(workspaceId: string, pageId: string) {
    return lastValueFrom(
      this.http.get<Page>(`/api/workspaces/${workspaceId}/pages/${pageId}`),
    );
  }

  createWorkspacePage(workspaceId: string, req: CreatePageRequest) {
    return lastValueFrom(
      this.http.post<Page>(`/api/workspaces/${workspaceId}/pages`, req),
    );
  }

  createTeamPage(workspaceId: string, teamId: string, req: CreatePageRequest) {
    return lastValueFrom(
      this.http.post<Page>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/pages`,
        req,
      ),
    );
  }

  updatePage(workspaceId: string, pageId: string, req: UpdatePageRequest) {
    return lastValueFrom(
      this.http.patch<Page>(
        `/api/workspaces/${workspaceId}/pages/${pageId}`,
        req,
      ),
    );
  }

  deletePage(workspaceId: string, pageId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/pages/${pageId}`),
    );
  }
}
