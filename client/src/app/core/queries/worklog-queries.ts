import { inject, Injectable } from '@angular/core';
import { WorklogRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class WorklogQueries {
  private readonly worklogRepo = inject(WorklogRepo);

  readonly keys = {
    mineByDateRange: (startDate: string, endDate: string) =>
      ['worklogs', startDate, endDate] as const,
    workspaceByDateRange: (workspaceId: number, startDate: string, endDate: string) =>
      ['workspace-worklogs', workspaceId, startDate, endDate] as const,
  };

  mineByDateRange(startDate: string, endDate: string) {
    return queryOptions({
      queryKey: this.keys.mineByDateRange(startDate, endDate),
      queryFn: () => this.worklogRepo.getMyWorkLogs(startDate, endDate),
    });
  }

  workspaceByDateRange(workspaceId: number, startDate: string, endDate: string) {
    return queryOptions({
      queryKey: this.keys.workspaceByDateRange(workspaceId, startDate, endDate),
      queryFn: () => this.worklogRepo.getWorkspaceWorkLogs(workspaceId, startDate, endDate),
    });
  }
}
