import { inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

const MY_ISSUES_PAGE = /\/my-issues$/;
const SPRINT_PAGE = /\/teams\/([^/]+)\/sprints\/([^/]+)$/;
const ISSUE_PAGE = /\/teams\/([^/]+)\/issues\/[^/]+$/;
const pathOf = (url: string) => url.split(/[?#]/)[0];

export type SprintOrigin = { teamId: string; sprintId: string };

@Service()
export class IssueOrigin {
  private readonly router = inject(Router);

  // An issue page sits under its team, so the team's links and breadcrumb match
  // it wherever the issue was opened from. This remembers whether the page
  // before it was My Issues or a sprint, which the sidebar and the header then
  // follow.
  private previousPath = '';
  private readonly fromMyIssues = signal(false);
  private readonly fromSprint = signal<SprintOrigin | undefined>(undefined);
  readonly openedFromMyIssues = this.fromMyIssues.asReadonly();
  readonly openedFromSprint = this.fromSprint.asReadonly();

  private readonly track = this.router.events
    .pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => pathOf(event.urlAfterRedirects)),
      startWith(pathOf(this.router.url)),
      takeUntilDestroyed(),
    )
    .subscribe((path) => {
      const issue = ISSUE_PAGE.exec(path);
      if (!issue) {
        this.previousPath = path;
        this.fromMyIssues.set(false);
        this.fromSprint.set(undefined);
        return;
      }

      this.fromMyIssues.set(MY_ISSUES_PAGE.test(this.previousPath));
      // A linked issue may be another team's, which is in none of its sprints.
      const [, teamId, sprintId] = SPRINT_PAGE.exec(this.previousPath) ?? [];
      this.fromSprint.set(
        teamId === issue[1] ? { teamId, sprintId } : undefined,
      );
    });
}
