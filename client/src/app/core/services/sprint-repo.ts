import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { CreateSprintRequest, Sprint, UpdateSprintRequest } from '../types';

@Injectable({
  providedIn: 'root',
})
export class SprintRepo {
  private readonly http = inject(HttpClient);

  getSprintsByWorkspaceId(workspaceId: number) {
    return lastValueFrom(
      this.http.get<Sprint[]>(apiUrl('/api/sprints'), {
        params: {
          workspaceId,
        },
      }),
    );
  }

  getSprintById(sprintId: number, workspaceId: number) {
    return lastValueFrom(
      this.http.get<Sprint>(apiUrl(`/api/sprints/${sprintId}`), {
        params: {
          workspaceId,
        },
      }),
    );
  }

  createSprint(request: CreateSprintRequest) {
    return lastValueFrom(this.http.post<Sprint>(apiUrl('/api/sprints'), request));
  }

  updateSprint(sprintId: number, workspaceId: number, request: UpdateSprintRequest) {
    return lastValueFrom(
      this.http.put<Sprint>(apiUrl(`/api/sprints/${sprintId}`), request, {
        params: {
          workspaceId,
        },
      }),
    );
  }

  deleteSprint(sprintId: number, workspaceId: number) {
    return lastValueFrom(
      this.http.delete<void>(apiUrl(`/api/sprints/${sprintId}`), {
        params: {
          workspaceId,
        },
      }),
    );
  }
}
