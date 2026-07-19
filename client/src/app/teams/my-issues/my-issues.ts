import { Component, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { params, queryParams, title } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideSearch } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Board } from '../team-issues/board/board';
import { Gantt } from '../team-issues/gantt/gantt';
import { IssueGroup } from '../team-issues/issue-group/issue-group';
import { IssueTable } from '../team-issues/issue-table/issue-table';
import { TeamIssuesViewSettings } from '../team-issues/team-issues-view-settings/team-issues-view-settings';
import { IssueViews } from '../team-issues/issue-views/issue-views';
import { IssueViewPayload } from '../team-issues/issue-views/issue-view-payload';
import { NewIssueDialog } from '../../workspaces/new-issue-dialog/new-issue-dialog';
import {
  coerceIssueViewMode,
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueViewSettings,
  normalizeIssueViewSettings,
} from '../team-issues/team-issues-view-settings/issue-view-settings';
import { IssueFilterBar } from '../../libs/ui/issue-filter-bar/issue-filter-bar';
import { IssueFilterAddButton } from '../../libs/ui/issue-filter-bar/issue-filter-add-button/issue-filter-add-button';
import {
  IssueFilter,
  IssueFilterField,
  MY_ISSUES_FILTER_FIELDS,
} from '../../libs/types';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
} from '../../libs/utils';
import { CurrentUserQuery, IssueQuery } from '../../libs/queries';
import { injectIssueRealtime } from '../../libs/realtime';

@Component({
  selector: 'vel-my-issues',
  imports: [
    Board,
    Gantt,
    IssueGroup,
    IssueTable,
    TeamIssuesViewSettings,
    IssueViews,
    NewIssueDialog,
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    IssueFilterAddButton,
    IssueFilterBar,
    NgIcon,
  ],
  templateUrl: './my-issues.html',
  styleUrl: './my-issues.css',
  providers: [provideIcons({ lucidePlus, lucideSearch })],
  host: { class: 'flex h-full flex-col' },
})
export class MyIssues {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly meQuery = inject(CurrentUserQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly pageTitle = title();
  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly routeQueryParams = queryParams<
    { view?: string | string[]; savedView?: string | string[] } & Partial<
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

  private readonly meQueryResult = injectQuery(() => ({
    ...this.meQuery.getMe(),
  }));
  readonly me = this.meQueryResult.data;

  private readonly myIssuesQuery = injectQuery(() => ({
    ...this.issueQueryService.getMyIssues(this.routeParams().workspaceId),
    enabled: !!this.routeParams().workspaceId,
  }));
  readonly myIssues = this.myIssuesQuery.data;

  private readonly syncPageTitle = effect(() => {
    this.pageTitle.set('My Issues');
  });

  protected readonly filterFields = MY_ISSUES_FILTER_FIELDS;

  readonly search = signal('');
  readonly filters = signal<IssueFilter[]>([]);
  readonly activeViewId = signal<string | null>(null);

  private readonly syncFiltersFromUrl = effect(() => {
    const urlFilters = decodeIssueFilters(this.routeQueryParams());

    if (!areIssueFiltersEqual(urlFilters, untracked(this.filters))) {
      this.filters.set(urlFilters);
    }
  });

  private readonly syncActiveViewFromUrl = effect(() => {
    const raw = this.routeQueryParams().savedView;
    const savedView = (Array.isArray(raw) ? raw[0] : raw) ?? null;

    if (savedView !== untracked(this.activeViewId)) {
      this.activeViewId.set(savedView);
    }
  });

  // Filters and view mode must be written to the URL in one navigation:
  // separate merge-navigations land one after the other, and the
  // sync-from-URL effect would read the not-yet-updated params in between
  // and revert freshly set state.
  private readonly syncStateToUrl = effect(() => {
    const desired: Record<string, string | null> = {
      ...encodeIssueFilters(this.filters()),
      view: this.viewSettings().viewMode,
      savedView: this.activeViewId(),
    };

    const rawParams = untracked(this.routeQueryParams) as Partial<
      Record<string, string | string[]>
    >;
    const isInSync = Object.entries(desired).every(([key, value]) => {
      const raw = rawParams[key];
      const rawValue = Array.isArray(raw) ? raw[0] : raw;
      return (rawValue ?? null) === value;
    });

    if (!isInSync) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: desired,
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
  }

  updateSearch(value: string) {
    this.search.set(value);
  }

  applyView(payload: IssueViewPayload) {
    this.filters.set(payload.filters);
    this.viewSettings.set(payload.settings);
  }

  updateTableColumns(columns: IssueColumnConfig[]) {
    this.viewSettings.update((settings) => ({
      ...settings,
      tableColumns: columns,
    }));
  }

  private viewModeFromQueryParam() {
    return coerceIssueViewMode(this.rawViewQueryParam());
  }

  private rawViewQueryParam() {
    const view = this.routeQueryParams().view;

    return Array.isArray(view) ? view[0] : view;
  }
}
