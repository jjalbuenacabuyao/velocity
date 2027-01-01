import { inject, Service } from '@angular/core';
import { QueryClient, queryOptions } from '@tanstack/angular-query';
import { MilestoneRepo } from '@core/api/milestone-repo';
import { STALE_TIME } from '@core/config';
import { invalidateRoadmap } from './roadmap-query';

const workspaceMilestonesKey = (workspaceId: string) => [
  'workspaces',
  workspaceId,
  'milestones',
];

// Under "issue", as whatever changes an issue may change how far one has come.
const projectMilestonesKey = ['issue', 'milestones'];

/** For whatever adds, changes or takes away a milestone. */
export function invalidateMilestones(client: QueryClient, workspaceId: string) {
  client.invalidateQueries({ queryKey: workspaceMilestonesKey(workspaceId) });
  client.invalidateQueries({ queryKey: projectMilestonesKey });
  invalidateRoadmap(client);
}

@Service()
export class MilestoneQuery {
  private readonly milestoneRepo = inject(MilestoneRepo);

  readonly keys = {
    workspaceMilestones: workspaceMilestonesKey,
    projectMilestones: (projectId: string) => [
      ...projectMilestonesKey,
      projectId,
    ],
  };

  getWorkspaceMilestones(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceMilestones(workspaceId),
      queryFn: () => this.milestoneRepo.getWorkspaceMilestones(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getProjectMilestones(workspaceId: string, projectId: string) {
    return queryOptions({
      queryKey: this.keys.projectMilestones(projectId),
      queryFn: () =>
        this.milestoneRepo.getProjectMilestones(workspaceId, projectId),
      staleTime: STALE_TIME,
    });
  }
}
