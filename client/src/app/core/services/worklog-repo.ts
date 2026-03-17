import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { UpdateWorklogRequest, WorkLog } from '@core/types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class WorklogRepo {
  private readonly http = inject(HttpClient);

  getMyWorkLogs(startDate: string, endDate: string) {
    return lastValueFrom(
      this.http.get<WorkLog[]>('/api/worklogs', {
        params: {
          startDate,
          endDate,
        },
      }),
    );
  }

  getWorkspaceWorkLogs(workspaceId: number, startDate: string, endDate: string) {
    return lastValueFrom(
      this.http.get<WorkLog[]>(`/api/workspaces/${workspaceId}/worklogs`, {
        params: {
          startDate,
          endDate,
        },
      }),
    );
  }

  createWorkLog(workLog: Partial<WorkLog>) {
    return lastValueFrom(this.http.post<WorkLog>('/api/worklogs', workLog));
  }

  updateWorkLog(workLogId: number, request: UpdateWorklogRequest) {
    return lastValueFrom(this.http.put<WorkLog>(`/api/worklogs/${workLogId}`, request));
  }

  deleteWorkLog(workLogId: number) {
    return lastValueFrom(this.http.delete(`/api/worklogs/${workLogId}`));
  }
}
