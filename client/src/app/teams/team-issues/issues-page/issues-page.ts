import { Component, computed, input, signal } from '@angular/core';
import { debounced, params } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCalendarDays,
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
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmToggleGroupImports } from '@_shared/ui/toggle-group/src';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { IssueFilterAddButton } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-add-button/issue-filter-add-button';
import { IssueFilterBar } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-bar';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssueFilterField, ISSUE_FILTER_FIELDS } from '@_shared/types';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { Board } from '../board/board';
import { Gantt } from '../gantt/gantt';
import { IssueCalendar } from '../issue-calendar/issue-calendar';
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
import { injectViewUrlState } from '../../view-url-state';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

@Component({
  selector: 'vel-issues-page',
  imports: [
    LoadError,
    Board,
    Gantt,
    IssueCalendar,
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
    HlmSkeletonImports,
    HlmToggleGroupImports,
    HlmTooltipImports,
    NgIcon,
  ],
  templateUrl: './issues-page.html',
  providers: [
    provideIcons({
      lucideCalendarDays,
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

  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();

  private readonly routeParams = params<{ teamId: string }>();
  // My Issues and each team remember their own.
  private readonly viewSettingsKey = computed(
    () =>
      `velocity:issue-view-settings:${this.routeParams().teamId ?? 'my-issues'}`,
  );
  readonly viewSettings = storage<IssueViewSettings>(
    this.viewSettingsKey,
    DEFAULT_ISSUE_VIEW_SETTINGS,
    {
      mergeResolver: (storedValue) => normalizeIssueViewSettings(storedValue),
    },
  );

  protected readonly spansTeams = computed(
    () => this.feedScope().kind === 'me',
  );
  readonly search = signal('');
  readonly debouncedSearch = debounced(this.search, 300);
  private readonly urlState = injectViewUrlState(
    this.viewSettings,
    coerceIssueViewMode,
  );
  readonly filters = this.urlState.filters;
  readonly activeViewId = this.urlState.activeViewId;

  protected readonly viewModes: {
    value: IssueViewMode;
    label: string;
    icon: string;
  }[] = [
    { value: 'list', label: 'List', icon: 'lucideList' },
    { value: 'kanban', label: 'Board', icon: 'lucideKanban' },
    { value: 'table', label: 'Table', icon: 'lucideTable' },
    { value: 'gantt', label: 'Gantt', icon: 'lucideChartGantt' },
    { value: 'calendar', label: 'Calendar', icon: 'lucideCalendarDays' },
  ];

  protected readonly filterCount = computed(() => this.filters().length);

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
