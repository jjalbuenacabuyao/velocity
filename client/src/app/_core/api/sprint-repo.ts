import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreateSprintRequest,
  FinishedSprint,
  FinishSprintRequest,
  Sprint,
  SprintWithProgress,
  UpdateSprintRequest,
} from '@_shared/types';

@Service()
export class SprintRepo {
  private http = inject(HttpClient);

  getTeamSprints(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<Sprint[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/sprints`,
      ),
    );
  }

  getTeamSprintsWithProgress(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<SprintWithProgress[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/sprints/progress`,
      ),
    );
  }

  createSprint(workspaceId: string, teamId: string, req: CreateSprintRequest) {
    return lastValueFrom(
      this.http.post<Sprint>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/sprints`,
        req,
      ),
    );
  }

  updateSprint(
    workspaceId: string,
    teamId: string,
    sprintId: string,
    req: UpdateSprintRequest,
  ) {
    return lastValueFrom(
      this.http.patch<Sprint>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/sprints/${sprintId}`,
        req,
      ),
    );
  }

  finishSprint(
    workspaceId: string,
    teamId: string,
    sprintId: string,
    req: FinishSprintRequest,
  ) {
    return lastValueFrom(
      this.http.post<FinishedSprint>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/sprints/${sprintId}/finish`,
        req,
      ),
    );
  }

  deleteSprint(workspaceId: string, teamId: string, sprintId: string) {
    return lastValueFrom(
      this.http.delete(
        `/api/workspaces/${workspaceId}/teams/${teamId}/sprints/${sprintId}`,
      ),
    );
  }
}
