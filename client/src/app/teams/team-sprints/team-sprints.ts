import { Component, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch } from '@ng-icons/lucide';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { storage } from '@signality/core/browser/storage';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { NewSprintPopover } from './new-sprint-popover/new-sprint-popover';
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
import { SPRINT_PAGE_FILTER_FIELDS } from '@_shared/types';
import { SprintViews } from './sprint-views/sprint-views';
import { injectViewUrlState } from '../view-url-state';
import { SprintViewPayload } from './sprint-views/sprint-view-payload';

@Component({
  selector: 'vel-team-sprints',
  imports: [
    HlmIconImports,
    HlmInputGroupImports,
    IssueFilterAddButton,
    IssueFilterBar,
    SprintViews,
    NgIcon,
    NewSprintPopover,
    SprintGroup,
    SprintTable,
    TeamSprintsViewSettings,
  ],
  templateUrl: './team-sprints.html',
  styleUrl: './team-sprints.css',
  providers: [provideIcons({ lucideSearch })],
  host: { class: 'flex h-full flex-col' },
})
export class TeamSprints {
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly permissions = injectTeamPermissions();
  protected readonly canManageSprints = this.permissions.canManageSprints;
  readonly viewSettings = storage<SprintViewSettings>(
    'velocity:sprint-view-settings',
    DEFAULT_SPRINT_VIEW_SETTINGS,
    {
      mergeResolver: (storedValue) => normalizeSprintViewSettings(storedValue),
    },
  );

  readonly search = signal('');
  readonly filterFields = SPRINT_PAGE_FILTER_FIELDS;
  private readonly urlState = injectViewUrlState(
    this.viewSettings,
    coerceSprintViewMode,
    SPRINT_PAGE_FILTER_FIELDS,
  );
  readonly filters = this.urlState.filters;
  readonly activeViewId = this.urlState.activeViewId;

  constructor() {
    this.viewSettings.set(this.viewSettings());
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
}
