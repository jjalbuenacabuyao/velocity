import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { WorkspaceRepo } from '../services';
import { CreateQueryResult, injectQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { MinimalWorkspace, Workspace } from '../types';

export const workspaceResolver: ResolveFn<Workspace | MinimalWorkspace | null> = (route, state) => {
  const queryClient = inject(QueryClient);
  const workspaceRepo = inject(WorkspaceRepo);
  const workspaceId = route.paramMap.get('id')!;

  if (!workspaceId) return null;

  return queryClient.fetchQuery({
    queryKey: [`workspace-${workspaceId}`],
    queryFn: () => workspaceRepo.getWorkspaceById(Number(workspaceId), false),
  });
};
