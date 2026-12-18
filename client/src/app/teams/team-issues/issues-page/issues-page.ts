import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { debounced, queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChartGantt,
  lucideKanban,
  lucideList,
  lucidePlus,
  lucideSearch,
  lucideTable,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmToggleGroupImports } from '@_shared/ui/toggle-group/src';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { IssueFilterAddButton } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-add-button/issue-filter-add-button';
import { IssueFilterBar } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-bar';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import {
  IssueFilter,
  IssueFilterField,
  ISSUE_FILTER_FIELDS,
} from '@_shared/types';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
} from '@_shared/utils';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { Board } from '../board/board';
import { Gantt } from '../gantt/gantt';
import { IssueGroup } from '../issue-group/issue-group';
import { IssueTable } from '../issue-table/issue-table';
import { IssueViewPayload } from '../issue-views/issue-view-payload';
import { IssueViews } from '../issue-views/issue-views';
import {
  coerceIssueViewMode,
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueViewMode,
  IssueViewSettings,
  normalizeIssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { TeamIssuesViewSettings } from '../team-issues-view-settings/team-issues-view-settings';

@Component({
  selector: 'vel-issues-page',
  imports: [
    Board,
    Gantt,
    IssueGroup,
    IssueTable,
    IssueViews,
    IssueFilterAddButton,
    IssueFilterBar,
    NewIssueDialog,
    TeamIssuesViewSettings,
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    HlmToggleGroupImports,
    HlmTooltipImports,
    NgIcon,
  ],
  templateUrl: './issues-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideIcons({
      lucideChartGantt,
      lucideKanban,
      lucideList,
      lucidePlus,
      lucideSearch,
      lucideTable,
    }),
  ],
  host: {
    class: 'flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
  },
})
export class IssuesPage {
  readonly feedScope = input.required<IssueListScope>();
  readonly savedViewTeamId = input<string | null | undefined>(undefined);
  readonly filterFields =
    input<readonly IssueFilterField[]>(ISSUE_FILTER_FIELDS);
  readonly defaultAssigneeId = input<string | null>(null);

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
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

  readonly search = signal('');
  readonly debouncedSearch = debounced(this.search, 300);
  readonly filters = signal<IssueFilter[]>([]);
  readonly activeViewId = signal<string | null>(null);

  protected readonly viewModes: {
    value: IssueViewMode;
    label: string;
    icon: string;
  }[] = [
    { value: 'list', label: 'List', icon: 'lucideList' },
    { value: 'kanban', label: 'Board', icon: 'lucideKanban' },
    { value: 'table', label: 'Table', icon: 'lucideTable' },
    { value: 'gantt', label: 'Gantt', icon: 'lucideChartGantt' },
  ];

  protected readonly filterCount = computed(() => this.filters().length);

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

  // A `?view=` in the URL (a shared link, a back button) wins over the stored
  // mode. Without one the stored mode stands and `syncStateToUrl` writes it
  // to the URL: an absent param must never read as "list". This has to run
  // before `syncStateToUrl`, or a deep link is overwritten by the stored mode
  // before it is read.
  private readonly syncViewModeFromUrl = effect(() => {
    const raw = this.routeQueryParams().view;
    const view = Array.isArray(raw) ? raw[0] : raw;
    if (view === undefined) return;

    const viewMode = coerceIssueViewMode(view);
    const settings = untracked(this.viewSettings);

    if (settings.viewMode !== viewMode) {
      this.viewSettings.set({ ...settings, viewMode });
    }
  });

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
  }

  protected updateSearch(value: string) {
    this.search.set(value);
  }

  protected selectViewMode(
    viewMode: IssueViewMode | IssueViewMode[] | null | undefined,
  ) {
    if (!viewMode || Array.isArray(viewMode)) return;

    this.viewSettings.update((settings) => ({ ...settings, viewMode }));
  }

  protected updateTableColumns(columns: IssueColumnConfig[]) {
    this.viewSettings.update((settings) => ({
      ...settings,
      tableColumns: columns,
    }));
  }

  protected applyView(payload: IssueViewPayload) {
    this.filters.set(payload.filters);
    this.viewSettings.set(payload.settings);
  }

  protected resetFilters() {
    this.search.set('');
    this.filters.set([]);
    this.activeViewId.set(null);
  }
}
