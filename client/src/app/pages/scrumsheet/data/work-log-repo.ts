import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { WorkLog } from '../../../core/types';

@Injectable({
  providedIn: 'root',
})
export class WorkLogRepo {
  private http = inject(HttpClient)

  getMyWorkLogs(userId:number, startDate: string, endDate: string) {
    return lastValueFrom(
      this.http.get<WorkLog[]>("/api/worklogs", {
        params: {
          userId,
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

  deleteWorkLog(workLogId: number) {
    return lastValueFrom(
      this.http.delete("/api/worklogs/" + workLogId)
    )
  }
}
