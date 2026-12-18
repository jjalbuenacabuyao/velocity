import { inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

const MY_ISSUES_PAGE = /\/my-issues$/;
const ISSUE_PAGE = /\/teams\/[^/]+\/issues\/[^/]+$/;
const pathOf = (url: string) => url.split(/[?#]/)[0];

@Service()
export class IssueOrigin {
  private readonly router = inject(Router);

  // An issue page sits under its team, so the team's links and breadcrumb match
  // it wherever the issue was opened from. This remembers whether the page
  // before it was My Issues, which the sidebar and the header then follow.
  private cameFromMyIssues = false;
  private readonly opened = signal(false);
  readonly openedFromMyIssues = this.opened.asReadonly();

  private readonly track = this.router.events
    .pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => pathOf(event.urlAfterRedirects)),
      startWith(pathOf(this.router.url)),
      takeUntilDestroyed(),
    )
    .subscribe((path) => {
      if (ISSUE_PAGE.test(path)) {
        this.opened.set(this.cameFromMyIssues);
        return;
      }

      this.cameFromMyIssues = MY_ISSUES_PAGE.test(path);
      this.opened.set(false);
    });
}
