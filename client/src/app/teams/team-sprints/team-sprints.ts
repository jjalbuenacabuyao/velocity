import { Component, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideSearch } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { NewSprintDialog } from './new-sprint-dialog/new-sprint-dialog';
import { SprintGroup } from './sprint-group/sprint-group';
import { SprintTable } from './sprint-table/sprint-table';
import { TeamSprintsViewSettings } from './team-sprints-view-settings/team-sprints-view-settings';
import {
  coerceSprintViewMode,
  DEFAULT_SPRINT_VIEW_SETTINGS,
  normalizeSprintViewSettings,
  SprintViewSettings,
} from './team-sprints-view-settings/sprint-view-settings';
import { IssueColumnConfig } from '../team-issues/team-issues-view-settings/issue-view-settings';
import { IssueFilterBar } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-bar';
import { IssueFilterAddButton } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-add-button/issue-filter-add-button';
import {
  IssueFilter,
  IssueFilterField,
  SPRINT_PAGE_FILTER_FIELDS,
} from '@_shared/types';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
} from '@_shared/utils';
import { SprintViews } from './sprint-views/sprint-views';
import { SprintViewPayload } from './sprint-views/sprint-view-payload';

@Component({
  selector: 'vel-team-sprints',
  imports: [
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    IssueFilterAddButton,
    IssueFilterBar,
    SprintViews,
    NgIcon,
    NewSprintDialog,
    SprintGroup,
    SprintTable,
    TeamSprintsViewSettings,
  ],
  templateUrl: './team-sprints.html',
  styleUrl: './team-sprints.css',
  providers: [provideIcons({ lucidePlus, lucideSearch })],
  host: { class: 'flex h-full flex-col' },
})
export class TeamSprints {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  // Subscribing here covers both view children, which read issues and sprints.
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly permissions = injectTeamPermissions();
  protected readonly canManageSprints = this.permissions.canManageSprints;
  private readonly queryParams = queryParams<
    { view?: string | string[]; savedView?: string | string[] } & Partial<
      Record<IssueFilterField, string | string[]>
    >
  >();

  readonly viewSettings = storage<SprintViewSettings>(
    'velocity:sprint-view-settings',
    DEFAULT_SPRINT_VIEW_SETTINGS,
    {
      mergeResolver: (storedValue) => normalizeSprintViewSettings(storedValue),
    },
  );

  readonly search = signal('');
  readonly filters = signal<IssueFilter[]>([]);
  readonly filterFields = SPRINT_PAGE_FILTER_FIELDS;
  readonly activeViewId = signal<string | null>(null);

  private readonly syncFiltersFromUrl = effect(() => {
    const urlFilters = decodeIssueFilters(
      this.queryParams(),
      SPRINT_PAGE_FILTER_FIELDS,
    );

    if (!areIssueFiltersEqual(urlFilters, untracked(this.filters))) {
      this.filters.set(urlFilters);
    }
  });

  private readonly syncActiveViewFromUrl = effect(() => {
    const raw = this.queryParams().savedView;
    const savedView = (Array.isArray(raw) ? raw[0] : raw) ?? null;

    if (savedView !== untracked(this.activeViewId)) {
      this.activeViewId.set(savedView);
    }
  });

  // Filters and the active saved view are written to the URL in one
  // navigation: separate merge-navigations land one after the other, and
  // the sync-from-URL effects would read the not-yet-updated params in
  // between and revert freshly set state (e.g. switching views would
  // require a second click).
  private readonly syncStateToUrl = effect(() => {
    const desired: Record<string, string | null> = {
      ...encodeIssueFilters(this.filters()),
      view: this.viewSettings().viewMode,
      savedView: this.activeViewId(),
    };

    const rawParams = untracked(this.queryParams) as Partial<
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

  applyView(payload: SprintViewPayload) {
    this.filters.set(payload.filters);
    this.viewSettings.set(payload.settings);
  }

  private viewModeFromQueryParam() {
    return coerceSprintViewMode(this.rawViewQueryParam());
  }

  private rawViewQueryParam() {
    const view = this.queryParams().view;

    return Array.isArray(view) ? view[0] : view;
  }
}
