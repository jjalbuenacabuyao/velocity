import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreateSprintStatusRequest,
  SprintStatus,
  UpdateSprintStatusRequest,
} from '@_shared/types';

@Service()
export class SprintStatusRepo {
  private http = inject(HttpClient);

  getWorkspaceSprintStatuses(workspaceId: string) {
    return lastValueFrom(
      this.http.get<SprintStatus[]>(
        `/api/workspaces/${workspaceId}/sprint-statuses`,
      ),
    );
  }

  createSprintStatus(workspaceId: string, req: CreateSprintStatusRequest) {
    return lastValueFrom(
      this.http.post<SprintStatus>(
        `/api/workspaces/${workspaceId}/sprint-statuses`,
        req,
      ),
    );
  }

  updateSprintStatus(
    workspaceId: string,
    sprintStatusId: string,
    req: UpdateSprintStatusRequest,
  ) {
    return lastValueFrom(
      this.http.patch<SprintStatus>(
        `/api/workspaces/${workspaceId}/sprint-statuses/${sprintStatusId}`,
        req,
      ),
    );
  }

  deleteSprintStatus(workspaceId: string, sprintStatusId: string) {
    return lastValueFrom(
      this.http.delete(
        `/api/workspaces/${workspaceId}/sprint-statuses/${sprintStatusId}`,
      ),
    );
  }
}
