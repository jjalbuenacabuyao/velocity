import { computed, inject, Signal } from '@angular/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { StatusQuery } from '@core/queries';
import { Issue } from '@_shared/types';
import { isIssueOverdue } from '@_shared/utils/issue-overdue';

export function injectIssueOverdue(
  issue: () => Pick<Issue, 'dueDate' | 'statusId'>,
): Signal<boolean> {
  const statusQueryService = inject(StatusQuery);
  const routeParams = params<{ workspaceId: string }>();

  const statusQuery = injectQuery(() => ({
    ...statusQueryService.getWorkspaceStatuses(routeParams().workspaceId ?? ''),
    enabled: routeParams().workspaceId !== undefined,
  }));

  return computed(() => isIssueOverdue(issue(), statusQuery.data() ?? []));
}
