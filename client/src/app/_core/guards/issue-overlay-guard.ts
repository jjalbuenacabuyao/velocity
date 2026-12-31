import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AS_PAGE, IssueOverlay } from '@core/navigation/issue-overlay';

/**
 * Opens an issue over the page that links to it. Its own page is for whoever
 * prefers it, or comes from somewhere that can't show it: a new tab, the back
 * button, the login page or another workspace.
 */
export const issueOverlayGuard: CanActivateFn = ({ params }) => {
  const router = inject(Router);
  const issueOverlay = inject(IssueOverlay);

  const navigation = router.currentNavigation();
  if (navigation?.trigger !== 'imperative') return true;
  if (navigation.extras.info === AS_PAGE) return true;
  if (issueOverlay.preferred() === 'page') return true;

  const [root, workspace] =
    router.parseUrl(router.url).root.children['primary']?.segments ?? [];
  const isInWorkspace =
    root?.path === 'workspaces' && workspace?.path === params['workspaceId'];

  return isInWorkspace ? issueOverlay.urlFor(params['issueId']) : true;
};
