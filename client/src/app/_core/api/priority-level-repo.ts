import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreatePriorityLevelRequest,
  PriorityLevel,
  UpdatePriorityLevelRequest,
} from '@_shared/types';

@Service()
export class PriorityLevelRepo {
  private http = inject(HttpClient);

  getWorkspacePriotityLevels(workspaceId: string) {
    return lastValueFrom(
      this.http.get<PriorityLevel[]>(
        `/api/workspaces/${workspaceId}/priority-levels`,
      ),
    );
  }

  createPriorityLevel(workspaceId: string, req: CreatePriorityLevelRequest) {
    return lastValueFrom(
      this.http.post<PriorityLevel>(
        `/api/workspaces/${workspaceId}/priority-levels`,
        req,
      ),
    );
  }

  updatePriorityLevel(
    workspaceId: string,
    priorityLevelId: string,
    req: UpdatePriorityLevelRequest,
  ) {
    return lastValueFrom(
      this.http.patch<PriorityLevel>(
        `/api/workspaces/${workspaceId}/priority-levels/${priorityLevelId}`,
        req,
      ),
    );
  }

  deletePriorityLevel(workspaceId: string, priorityLevelId: string) {
    return lastValueFrom(
      this.http.delete(
        `/api/workspaces/${workspaceId}/priority-levels/${priorityLevelId}`,
      ),
    );
  }
}
