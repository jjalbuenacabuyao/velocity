import { computed, inject } from '@angular/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query';
import { SprintStatusQuery } from '@core/queries';
import { Sprint, SprintStatusType } from '@_shared/types';
import { sprintStageOf } from '@_shared/utils';

/** Whether a status starts or finishes the sprint, which is asked about first. */
export function injectAsksFirst() {
  const sprintStatusQuery = inject(SprintStatusQuery);
  const routeParams = params<{ workspaceId: string }>();
  const workspaceId = computed(() => routeParams().workspaceId);
  const statusesQuery = injectQuery(() => ({
    ...sprintStatusQuery.getWorkspaceSprintStatuses(workspaceId() ?? ''),
    enabled: workspaceId() !== undefined,
  }));

  return (sprint: Sprint, statusId: string) => {
    const statuses = statusesQuery.data() ?? [];
    const stage = sprintStageOf(statuses, statusId);

    return (
      (stage === SprintStatusType.Active || stage === SprintStatusType.Done) &&
      stage !== sprintStageOf(statuses, sprint.sprintStatusId)
    );
  };
}
