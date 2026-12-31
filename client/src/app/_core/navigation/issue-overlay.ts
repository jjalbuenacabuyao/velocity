import { computed, inject, Service } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { Issue } from '@_shared/types';
import { IssueOrigin } from './issue-origin';

export type IssueView = 'drawer' | 'dialog' | 'page';

/** The `info` of a navigation to an issue's own page, whatever the view. */
export const AS_PAGE = 'issue-as-page';

/**
 * How issues open, which is remembered, and the one shown over the page, which
 * the URL keeps as `?issue=`.
 */
@Service()
export class IssueOverlay {
  private readonly router = inject(Router);
  private readonly issueOrigin = inject(IssueOrigin);
  private readonly urlParams = queryParams<{ issue?: string | string[] }>();

  /** The view that was last chosen. */
  readonly preferred = storage<IssueView>('velocity:issue-view', 'drawer');

  /** The view of an issue over the page. */
  readonly view = computed(() =>
    this.preferred() === 'dialog' ? 'dialog' : 'drawer',
  );

  readonly issueId = computed(() => {
    const { issue } = this.urlParams();
    return (Array.isArray(issue) ? issue[0] : issue) || null;
  });

  /** A page, by default the one that is open, with the issue over it. */
  urlFor(issueId: string, page = this.router.url): UrlTree {
    const url = this.router.parseUrl(page);
    url.queryParams = { ...url.queryParams, issue: issueId };
    return url;
  }

  /**
   * Moves an issue from its own page to over the one it was opened from. It takes
   * the page's place in the history, so that going back leaves the issue.
   */
  leavePage(issue: Issue) {
    const page = this.issueOrigin.pageBefore(issue);
    void this.router.navigateByUrl(this.urlFor(issue.id, page), {
      replaceUrl: true,
    });
  }

  close() {
    if (!this.issueId()) return;

    void this.router.navigate([], {
      queryParams: { issue: null },
      queryParamsHandling: 'merge',
    });
  }
}
