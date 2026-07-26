import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { debounced, params, queryParams, title } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideSearch } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { Board } from './board/board';
import { Gantt } from './gantt/gantt';
import { IssueGroup } from './issue-group/issue-group';
import { IssueTable } from './issue-table/issue-table';
import { TeamIssuesViewSettings } from './team-issues-view-settings/team-issues-view-settings';
import { NewIssueDialog } from '../../workspaces/new-issue-dialog/new-issue-dialog';
import {
  coerceIssueViewMode,
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueViewSettings,
  normalizeIssueViewSettings,
} from './team-issues-view-settings/issue-view-settings';
import { IssueFilterBar } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-bar';
import { IssueFilterAddButton } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-add-button/issue-filter-add-button';
import { IssueViews } from './issue-views/issue-views';
import { IssueViewPayload } from './issue-views/issue-view-payload';
import { IssueFilter, IssueFilterField } from '@_shared/types';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
} from '@_shared/utils';
import { TeamQuery } from '@core/queries';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';

@Component({
  selector: 'vel-team-issues',
  imports: [
    Board,
    Gantt,
    IssueGroup,
    IssueTable,
    TeamIssuesViewSettings,
    NewIssueDialog,
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    IssueFilterAddButton,
    IssueFilterBar,
    IssueViews,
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
  private readonly teamQueryService = inject(TeamQuery);
  // The view children read both caches — they group issues by sprint.
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly pageTitle = title();
  private readonly routeParams = params<{ workspaceId: string; teamId: string }>();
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

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.routeParams().workspaceId ?? '',
      this.routeParams().teamId ?? '',
    ),
    enabled:
      this.routeParams().workspaceId !== undefined &&
      this.routeParams().teamId !== undefined,
  }));
  private readonly team = this.teamQuery.data;
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;

    this.pageTitle.set(`${team.teamCode} | Issues`);
  });

  readonly feedScope = computed<IssueListScope>(() => ({
    kind: 'team',
    teamId: this.routeParams().teamId,
  }));

  readonly search = signal('');
  readonly debouncedSearch = debounced(this.search, 300);
  readonly filters = signal<IssueFilter[]>([]);
  readonly activeViewId = signal<string | null>(null);

  private readonly syncActiveViewFromUrl = effect(() => {
    const raw = this.routeQueryParams().savedView;
    const savedView = (Array.isArray(raw) ? raw[0] : raw) ?? null;

    if (savedView !== untracked(this.activeViewId)) {
      this.activeViewId.set(savedView);
    }
  });

  private readonly syncFiltersFromUrl = effect(() => {
    const urlFilters = decodeIssueFilters(this.routeQueryParams());

    if (!areIssueFiltersEqual(urlFilters, untracked(this.filters))) {
      this.filters.set(urlFilters);
    }
  });

  // Filters, view mode, and the active saved view must be written to the
  // URL in one navigation: separate merge-navigations land one after the
  // other, and the sync-from-URL effects would read the not-yet-updated
  // params in between and revert freshly set state (e.g. switching views
  // required a second click).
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

  updateTableColumns(columns: IssueColumnConfig[]) {
    this.viewSettings.update((settings) => ({
      ...settings,
      tableColumns: columns,
    }));
  }

  applyView(payload: IssueViewPayload) {
    this.filters.set(payload.filters);
    this.viewSettings.set(payload.settings);
  }

  private viewModeFromQueryParam() {
    return coerceIssueViewMode(this.rawViewQueryParam());
  }

  private rawViewQueryParam() {
    const view = this.routeQueryParams().view;

    return Array.isArray(view) ? view[0] : view;
  }
}
