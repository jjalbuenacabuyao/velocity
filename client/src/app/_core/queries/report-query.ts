import { inject, Service } from '@angular/core';
import { QueryClient, queryOptions } from '@tanstack/angular-query';
import { ReportRepo } from '@core/api/report-repo';
import { STALE_TIME } from '@core/config';
import { localTimeZone } from '@_shared/utils/local-time-zone';

// Under "issue", as whatever changes an issue refetches what starts with that.
const reportsKey = ['issue', 'report'];

/** For a sprint that starts or finishes, which changes no issue. */
export function invalidateReports(client: QueryClient) {
  client.invalidateQueries({ queryKey: reportsKey });
}

@Service()
export class ReportQuery {
  private readonly reportRepo = inject(ReportRepo);

  readonly keys = {
    sprint: (sprintId: string) => [...reportsKey, 'sprint', sprintId],
    team: (teamId: string, weeks: number) => [
      ...reportsKey,
      'team',
      teamId,
      weeks,
    ],
  };

  getSprintReport(workspaceId: string, sprintId: string) {
    return queryOptions({
      queryKey: this.keys.sprint(sprintId),
      queryFn: () =>
        this.reportRepo.getSprintReport(workspaceId, sprintId, localTimeZone()),
      staleTime: STALE_TIME,
    });
  }

  getTeamReport(workspaceId: string, teamId: string, weeks: number) {
    return queryOptions({
      queryKey: this.keys.team(teamId, weeks),
      queryFn: () =>
        this.reportRepo.getTeamReport(
          workspaceId,
          teamId,
          weeks,
          localTimeZone(),
        ),
      staleTime: STALE_TIME,
      // Another team's report must not stand in for this one's.
      placeholderData: (previous, previousQuery) =>
        previousQuery?.queryKey[3] === teamId ? previous : undefined,
    });
  }
}
