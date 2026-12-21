import { computed, inject, Signal } from '@angular/core';
import { injectQueries } from '@tanstack/angular-query';
import { SprintQuery } from './sprint-query';

/** The sprints of several teams, which each take a request, as one list. */
export function injectTeamSprints(
  workspaceId: Signal<string | undefined>,
  teamIds: Signal<string[]>,
) {
  const sprintQuery = inject(SprintQuery);
  const queries = injectQueries(() => ({
    queries: teamIds().map((teamId) => ({
      ...sprintQuery.getTeamSprints(workspaceId() ?? '', teamId),
      enabled: workspaceId() !== undefined,
    })),
  }));
  // Undefined until every team's have arrived.
  const sprints = computed(() => {
    const results = queries();
    if (results.length === 0 || results.some((result) => !result.data())) {
      return undefined;
    }

    return results.flatMap((result) => result.data() ?? []);
  });

  return { queries, sprints };
}
