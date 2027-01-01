import { computed, inject, Signal } from '@angular/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query';
import { ProjectMilestone } from '@_shared/types';
import { MilestoneQuery } from './milestone-query';

/**
 * A project's milestones, or none without a project. Undefined until they have
 * arrived.
 */
export function injectProjectMilestones(
  projectId: () => string | null,
): Signal<ProjectMilestone[] | undefined> {
  const milestoneQuery = inject(MilestoneQuery);
  const routeParams = params<{ workspaceId: string }>();
  const query = injectQuery(() => ({
    ...milestoneQuery.getWorkspaceMilestones(routeParams().workspaceId ?? ''),
    enabled: routeParams().workspaceId !== undefined && projectId() !== null,
  }));

  return computed(() => {
    const id = projectId();
    if (id === null) return [];

    return query.data()?.filter((milestone) => milestone.projectId === id);
  });
}
