import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  MilestoneProgress,
  ProjectMilestone,
  SaveMilestoneRequest,
} from '@_shared/types';

@Service()
export class MilestoneRepo {
  private readonly http = inject(HttpClient);

  getWorkspaceMilestones(workspaceId: string) {
    return lastValueFrom(
      this.http.get<ProjectMilestone[]>(
        `/api/workspaces/${workspaceId}/milestones`,
      ),
    );
  }

  getProjectMilestones(workspaceId: string, projectId: string) {
    return lastValueFrom(
      this.http.get<MilestoneProgress[]>(this.url(workspaceId, projectId)),
    );
  }

  createMilestone(
    workspaceId: string,
    projectId: string,
    req: SaveMilestoneRequest,
  ) {
    return lastValueFrom(
      this.http.post<MilestoneProgress>(this.url(workspaceId, projectId), req),
    );
  }

  updateMilestone(
    workspaceId: string,
    projectId: string,
    milestoneId: string,
    req: SaveMilestoneRequest,
  ) {
    return lastValueFrom(
      this.http.patch<MilestoneProgress>(
        `${this.url(workspaceId, projectId)}/${milestoneId}`,
        req,
      ),
    );
  }

  deleteMilestone(workspaceId: string, projectId: string, milestoneId: string) {
    return lastValueFrom(
      this.http.delete<void>(
        `${this.url(workspaceId, projectId)}/${milestoneId}`,
      ),
    );
  }

  private url(workspaceId: string, projectId: string) {
    return `/api/workspaces/${workspaceId}/projects/${projectId}/milestones`;
  }
}
