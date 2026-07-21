import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateViewRequest, UpdateViewRequest, View, ViewType } from '@_shared/types';

@Service()
export class ViewRepo {
  private http = inject(HttpClient);

  getTeamViews(workspaceId: string, teamId: string, type: ViewType) {
    return lastValueFrom(
      this.http.get<View[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/views`,
        { params: { type } },
      ),
    );
  }

  createView(workspaceId: string, teamId: string, req: CreateViewRequest) {
    return lastValueFrom(
      this.http.post<View>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/views`,
        req,
      ),
    );
  }

  updateView(
    workspaceId: string,
    teamId: string,
    viewId: string,
    req: UpdateViewRequest,
  ) {
    return lastValueFrom(
      this.http.patch<View>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/views/${viewId}`,
        req,
      ),
    );
  }

  deleteView(workspaceId: string, teamId: string, viewId: string) {
    return lastValueFrom(
      this.http.delete(
        `/api/workspaces/${workspaceId}/teams/${teamId}/views/${viewId}`,
      ),
    );
  }

  // Personal, team-less views for the "My Issues" page.

  getMyViews(workspaceId: string, type: ViewType) {
    return lastValueFrom(
      this.http.get<View[]>(`/api/me/views`, {
        params: { workspaceId, type },
      }),
    );
  }

  createMyView(workspaceId: string, req: CreateViewRequest) {
    return lastValueFrom(
      this.http.post<View>(`/api/me/views`, req, {
        params: { workspaceId },
      }),
    );
  }

  updateMyView(workspaceId: string, viewId: string, req: UpdateViewRequest) {
    return lastValueFrom(
      this.http.patch<View>(`/api/me/views/${viewId}`, req, {
        params: { workspaceId },
      }),
    );
  }

  deleteMyView(workspaceId: string, viewId: string) {
    return lastValueFrom(
      this.http.delete(`/api/me/views/${viewId}`, {
        params: { workspaceId },
      }),
    );
  }
}
