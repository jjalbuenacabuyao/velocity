import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  ChangeScope,
  CreateScrumSeriesRequest,
  CreateScrumTaskRequest,
  ScrumTask,
  ScrumTaskSeries,
  UpdateScrumDayRequest,
  UpdateScrumSeriesRequest,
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

  createSeries(workspaceId: string, req: CreateScrumSeriesRequest) {
    return lastValueFrom(
      this.http.post<ScrumTask>(
        `/api/workspaces/${workspaceId}/scrum-series`,
        req,
      ),
    );
  }

  /** Changes a day of a repeating task, or it and those after it. */
  updateDay(
    workspaceId: string,
    day: ScrumTaskSeries,
    scope: ChangeScope,
    req: UpdateScrumDayRequest | UpdateScrumSeriesRequest,
  ) {
    return lastValueFrom(
      this.http.patch<ScrumTask | null>(
        this.dayUrl(workspaceId, day, scope),
        req,
      ),
    );
  }

  deleteDay(workspaceId: string, day: ScrumTaskSeries, scope: ChangeScope) {
    return lastValueFrom(
      this.http.delete<void>(this.dayUrl(workspaceId, day, scope)),
    );
  }

  private dayUrl(
    workspaceId: string,
    { id, occursOn }: ScrumTaskSeries,
    scope: ChangeScope,
  ) {
    const days = scope === 'later' ? 'from' : 'days';

    return `/api/workspaces/${workspaceId}/scrum-series/${id}/${days}/${occursOn}`;
  }
}
