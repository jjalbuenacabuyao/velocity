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

  getStatusesByProjectId(projectId: number) {
    return lastValueFrom(
      this.http.get<Status[]>(apiUrl('/api/statuses'), {
        params: {
          projectId,
        },
      }),
    );
  }

  createStatus(request: CreateStatusRequest) {
    return lastValueFrom(this.http.post<Status>(apiUrl('/api/statuses'), request));
  }

  updateStatus(id: number, projectId: number, request: UpdateStatusRequest) {
    return lastValueFrom(
      this.http.put<Status>(apiUrl(`/api/statuses/${id}`), request, {
        params: {
          projectId,
        },
      }),
    );
  }

  deleteStatus(id: number, projectId: number) {
    return lastValueFrom(
      this.http.delete(apiUrl(`/api/statuses/${id}`), {
        params: {
          projectId,
        },
      }),
    );
  }
}
