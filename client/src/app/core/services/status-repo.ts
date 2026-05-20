import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { CreateStatusRequest, Status, UpdateStatusRequest } from '../types';

@Injectable({
  providedIn: 'root',
})
export class StatusRepo {
  private readonly http = inject(HttpClient);

  getStatusesByWorkspaceId(workspaceId: number) {
    return lastValueFrom(
      this.http.get<Status[]>(apiUrl('/api/statuses'), {
        params: {
          workspaceId,
        },
      }),
    );
  }

  createStatus(request: CreateStatusRequest) {
    return lastValueFrom(this.http.post<Status>(apiUrl('/api/statuses'), request));
  }

  updateStatus(id: number, workspaceId: number, request: UpdateStatusRequest) {
    return lastValueFrom(
      this.http.put<Status>(apiUrl(`/api/statuses/${id}`), request, {
        params: {
          workspaceId,
        },
      }),
    );
  }

  deleteStatus(id: number, workspaceId: number) {
    return lastValueFrom(
      this.http.delete(apiUrl(`/api/statuses/${id}`), {
        params: {
          workspaceId,
        },
      }),
    );
  }
}
