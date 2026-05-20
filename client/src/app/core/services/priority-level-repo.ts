import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { CreatePriorityLevelRequest, PriorityLevel, UpdatePriorityLevelRequest } from '../types';

@Injectable({
  providedIn: 'root',
})
export class PriorityLevelRepo {
  private readonly http = inject(HttpClient);

  getPriorityLevelsByWorkspaceId(workspaceId: number) {
    return lastValueFrom(
      this.http.get<PriorityLevel[]>(apiUrl('/api/prioritylevels'), {
        params: {
          workspaceId,
        },
      }),
    );
  }

  createPriorityLevel(request: CreatePriorityLevelRequest) {
    return lastValueFrom(this.http.post<PriorityLevel>(apiUrl('/api/prioritylevels'), request));
  }

  updatePriorityLevel(id: number, workspaceId: number, request: UpdatePriorityLevelRequest) {
    return lastValueFrom(
      this.http.put<PriorityLevel>(apiUrl(`/api/prioritylevels/${id}`), request, {
        params: {
          workspaceId,
        },
      }),
    );
  }

  deletePriorityLevel(id: number, workspaceId: number) {
    return lastValueFrom(
      this.http.delete(apiUrl(`/api/prioritylevels/${id}`), {
        params: {
          workspaceId,
        },
      }),
    );
  }
}
