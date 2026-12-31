import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreateScrumTaskRequest,
  ScrumTask,
  UpdateScrumTaskRequest,
  User,
} from '@_shared/types';

@Service()
export class ScrumsheetRepo {
  private readonly http = inject(HttpClient);

  /** The people whose scrumsheets the user may see. */
  getOwners(workspaceId: string) {
    return lastValueFrom(
      this.http.get<User[]>(`/api/workspaces/${workspaceId}/scrumsheets`),
    );
  }

  getTasks(workspaceId: string, userId: string, from: string, to: string) {
    return lastValueFrom(
      this.http.get<ScrumTask[]>(
        `/api/workspaces/${workspaceId}/scrumsheets/${userId}`,
        { params: { from, to } },
      ),
    );
  }

  createTask(workspaceId: string, req: CreateScrumTaskRequest) {
    return lastValueFrom(
      this.http.post<ScrumTask>(
        `/api/workspaces/${workspaceId}/scrum-tasks`,
        req,
      ),
    );
  }

  updateTask(workspaceId: string, taskId: string, req: UpdateScrumTaskRequest) {
    return lastValueFrom(
      this.http.patch<ScrumTask>(
        `/api/workspaces/${workspaceId}/scrum-tasks/${taskId}`,
        req,
      ),
    );
  }

  deleteTask(workspaceId: string, taskId: string) {
    return lastValueFrom(
      this.http.delete<void>(
        `/api/workspaces/${workspaceId}/scrum-tasks/${taskId}`,
      ),
    );
  }
}
