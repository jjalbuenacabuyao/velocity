import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { SprintReport, TeamReport } from '@_shared/types';

@Service()
export class ReportRepo {
  private readonly http = inject(HttpClient);

  /** Null for a sprint that hasn't started. */
  getSprintReport(workspaceId: string, sprintId: string, timeZone: string) {
    return lastValueFrom(
      this.http.get<SprintReport | null>(
        `/api/workspaces/${workspaceId}/sprints/${sprintId}/report`,
        { params: { timeZone } },
      ),
    );
  }

  getTeamReport(
    workspaceId: string,
    teamId: string,
    weeks: number,
    timeZone: string,
  ) {
    return lastValueFrom(
      this.http.get<TeamReport>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/reports`,
        { params: { weeks, timeZone } },
      ),
    );
  }
}
