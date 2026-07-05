import { Component, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { queryParams, title } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideSearch } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { Board } from './board/board';
import { IssueGroup } from './issue-group/issue-group';
import { TeamIssuesViewSettings } from './team-issues-view-settings/team-issues-view-settings';
import { NewIssueDialog } from '../../workspaces/new-issue-dialog/new-issue-dialog';
import {
  coerceIssueViewMode,
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueViewSettings,
  normalizeIssueViewSettings,
} from './team-issues-view-settings/issue-view-settings';
import { IssueFilterBar } from '../../libs/ui/issue-filter-bar/issue-filter-bar';
import { IssueFilter, IssueFilterField } from '../../libs/types';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
} from '../../libs/utils';

@Component({
  selector: 'vel-team-issues',
  imports: [
    Board,
    IssueGroup,
    TeamIssuesViewSettings,
    NewIssueDialog,
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    IssueFilterBar,
    NgIcon,
  ],
  templateUrl: './team-issues.html',
  styleUrl: './team-issues.css',
  providers: [provideIcons({ lucidePlus, lucideSearch })],
  host: { class: 'flex h-full flex-col' },
})
export class TeamIssues {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private pageTitle = title();
  private readonly queryParams = queryParams<
    { view?: string | string[] } & Partial<
      Record<IssueFilterField, string | string[]>
    >
  >();

  readonly viewSettings = storage<IssueViewSettings>(
    'velocity:issue-view-settings',
    DEFAULT_ISSUE_VIEW_SETTINGS,
    {
      mergeResolver: (storedValue) => normalizeIssueViewSettings(storedValue),
    },
  );

  readonly search = signal('');
  readonly filters = signal<IssueFilter[]>([]);

  private readonly syncFiltersFromUrl = effect(() => {
    const urlFilters = decodeIssueFilters(this.queryParams());

    if (!areIssueFiltersEqual(urlFilters, untracked(this.filters))) {
      this.filters.set(urlFilters);
    }
  });

  private readonly syncFiltersToUrl = effect(() => {
    const encoded = encodeIssueFilters(this.filters());
    const rawParams = untracked(this.queryParams);
    const isInSync = Object.entries(encoded).every(([field, value]) => {
      const raw = rawParams[field as IssueFilterField];
      const rawValue = Array.isArray(raw) ? raw[0] : raw;
      return (rawValue ?? null) === value;
    });

    if (!isInSync) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: encoded,
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  });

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

  updateSearch(value: string) {
    this.search.set(value);
  }

  private viewModeFromQueryParam() {
    return coerceIssueViewMode(this.rawViewQueryParam());
  }

  private rawViewQueryParam() {
    const view = this.queryParams().view;

    return Array.isArray(view) ? view[0] : view;
  }
}
