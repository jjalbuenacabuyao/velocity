import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { UpdateWorklogRequest, WorkLog } from '../../../core/types';

@Injectable({
  providedIn: 'root',
})
export class WorkLogRepo {
  private http = inject(HttpClient)

  getMyWorkLogs(startDate: string, endDate: string) {
    return lastValueFrom(
      this.http.get<WorkLog[]>("/api/worklogs", {
        params: {
          startDate,
          endDate
        }
      })
    )
  }

  createWorkLog(workLog: Partial<WorkLog>) {
    return lastValueFrom(
      this.http.post<WorkLog>("/api/worklogs", workLog)
    )
  }

  updateWorkLog(workLogId: number, request: UpdateWorklogRequest) {
    return lastValueFrom(
      this.http.put<WorkLog>("/api/worklogs/" + workLogId, request)
    )
  }

  deleteWorkLog(workLogId: number) {
    return lastValueFrom(
      this.http.delete("/api/worklogs/" + workLogId)
    )
  }
}
