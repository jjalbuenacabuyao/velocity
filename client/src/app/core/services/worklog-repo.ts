import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { UpdateWorklogRequest, WorkLog } from '@core/types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class WorklogRepo {
  private readonly http = inject(HttpClient);

  getMyWorkLogs(startDate: string, endDate: string) {
    return lastValueFrom(
      this.http.get<WorkLog[]>(apiUrl('/api/worklogs'), {
        params: {
          startDate,
          endDate,
        },
      }),
    );
  }

  getWorkspaceWorkLogs(workspaceId: number, startDate: string, endDate: string) {
    return lastValueFrom(
      this.http.get<WorkLog[]>(apiUrl(`/api/workspaces/${workspaceId}/worklogs`), {
        params: {
          startDate,
          endDate,
        },
      }),
    );
  }

  createWorkLog(workLog: Partial<WorkLog>) {
    return lastValueFrom(this.http.post<WorkLog>(apiUrl('/api/worklogs'), workLog));
  }

  updateWorkLog(workLogId: number, request: UpdateWorklogRequest) {
    return lastValueFrom(this.http.put<WorkLog>(apiUrl(`/api/worklogs/${workLogId}`), request));
  }

  deleteWorkLog(workLogId: number) {
    return lastValueFrom(this.http.delete(apiUrl(`/api/worklogs/${workLogId}`)));
  }
}
