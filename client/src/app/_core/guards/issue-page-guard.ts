import { inject, Injector } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query';
import { IssueOverlay } from '@core/navigation/issue-overlay';

/**
 * Takes whoever prefers an issue's own page there from a URL with the issue over
 * a page: one from before they chose so, or from someone else.
 */
export const issuePageGuard: CanActivateFn = async ({
  params,
  queryParamMap,
}) => {
  const router = inject(Router);
  const injector = inject(Injector);
  const queryClient = inject(QueryClient);
  const issueOverlay = inject(IssueOverlay);

  const issueId = queryParamMap.get('issue');
  if (!issueId || issueOverlay.preferred() !== 'page') return true;

  const workspaceId: string = params['workspaceId'];
  try {
    // Loaded here because guards are in the startup bundle.
    const { IssueQuery } = await import('@core/queries/issue-query');
    const { teamId } = await queryClient.ensureQueryData(
      injector.get(IssueQuery).getIssueById(workspaceId, issueId),
    );

    return router.createUrlTree([
      '/workspaces',
      workspaceId,
      'teams',
      teamId,
      'issues',
      issueId,
    ]);
  } catch {
    // The drawer says that it can't be opened.
    return true;
  }
};
