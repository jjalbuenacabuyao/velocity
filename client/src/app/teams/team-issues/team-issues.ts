import { Component, effect, inject, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { Board } from './board/board';
import { IssueGroup } from './issue-group/issue-group';
import { TeamIssuesViewSettings } from './team-issues-view-settings/team-issues-view-settings';
import {
  coerceIssueViewMode,
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueViewSettings,
  normalizeIssueViewSettings,
} from './team-issues-view-settings/issue-view-settings';

@Component({
  selector: 'vel-team-issues',
  imports: [Board, IssueGroup, TeamIssuesViewSettings],
  templateUrl: './team-issues.html',
  styleUrl: './team-issues.css',
})
export class TeamIssues {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly queryParams = queryParams<{ view?: string | string[] }>();

  readonly viewSettings = storage<IssueViewSettings>(
    'velocity:issue-view-settings',
    DEFAULT_ISSUE_VIEW_SETTINGS,
    {
      mergeResolver: (storedValue) => normalizeIssueViewSettings(storedValue),
    },
  );

  constructor() {
    this.viewSettings.set(this.viewSettings());

    effect(() => {
      const viewMode = this.viewModeFromQueryParam();
      const settings = untracked(this.viewSettings);

      if (settings.viewMode !== viewMode) {
        this.viewSettings.set({
          ...settings,
          viewMode,
        });
      }
    });

    effect(() => {
      const viewMode = this.viewSettings().viewMode;
      const rawView = untracked(() => this.rawViewQueryParam());

      if (rawView !== viewMode) {
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { view: viewMode },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });
  }

  private viewModeFromQueryParam() {
    return coerceIssueViewMode(this.rawViewQueryParam());
  }

  private rawViewQueryParam() {
    const view = this.queryParams().view;

    return Array.isArray(view) ? view[0] : view;
  }
}
