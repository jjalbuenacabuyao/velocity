import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown, lucideLock, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params, title } from '@signality/core';
import { TeamQuery, ViewQuery } from '../../../libs/queries';
import { ViewMutation } from '../../../libs/mutations';
import { IssueFilter, View } from '../../../libs/types';
import { areIssueFiltersEqual } from '../../../libs/utils';
import { RenameViewDialog } from '../../../libs/ui/rename-view-dialog/rename-view-dialog';
import { DeleteViewAlertDialog } from '../../../libs/ui/delete-view-alert-dialog/delete-view-alert-dialog';
import {
  DEFAULT_SPRINT_VIEW_SETTINGS,
  SprintViewSettings,
} from '../team-sprints-view-settings/sprint-view-settings';
import {
  areSprintViewSettingsEqual,
  parseSprintViewPayload,
  serializeSprintViewPayload,
  SprintViewPayload,
} from './sprint-view-payload';
import { SaveSprintViewDialog } from './save-sprint-view-dialog/save-sprint-view-dialog';

@Component({
  selector: 'vel-sprint-views',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    SaveSprintViewDialog,
    RenameViewDialog,
    DeleteViewAlertDialog,
  ],
  templateUrl: './sprint-views.html',
  styleUrl: './sprint-views.css',
  viewProviders: [provideIcons({ lucideChevronDown, lucideLock, lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SprintViews {
  private readonly viewQueryService = inject(ViewQuery);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly viewMutationService = inject(ViewMutation);

  readonly settings = input.required<SprintViewSettings>();
  readonly filters = input.required<IssueFilter[]>();
  readonly activeViewId = model<string | null>(null);
  readonly applyView = output<SprintViewPayload>();

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(this.workspaceId(), this.teamId()),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly team = this.teamQuery.data;

  readonly viewsQuery = injectQuery(() => ({
    ...this.viewQueryService.getTeamViews(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
      'sprints',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly views = this.viewsQuery.data;

  readonly activeView = computed(() => {
    const id = this.activeViewId();
    if (id === null) return null;

    return (this.views() ?? []).find((view) => view.id === id) ?? null;
  });

  readonly isModified = computed(() => {
    const view = this.activeView();
    if (!view) return false;

    const payload = parseSprintViewPayload(view.payload);
    return (
      !areIssueFiltersEqual(payload.filters, this.filters()) ||
      !areSprintViewSettingsEqual(payload.settings, this.settings())
    );
  });

  readonly updateMutation = injectMutation(() => ({
    ...this.viewMutationService.update(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
      'sprints',
      this.activeViewId() ?? '',
    ),
  }));

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;
    this.pageTitle.set(`${team.teamCode} | Sprints`);
  });

  selectAllSprints() {
    this.activeViewId.set(null);
    this.applyView.emit({
      settings: DEFAULT_SPRINT_VIEW_SETTINGS,
      filters: [],
    });
  }

  selectView(view: View) {
    this.activeViewId.set(view.id);
    this.applyView.emit(parseSprintViewPayload(view.payload));
  }

  updateActiveView() {
    if (!this.activeView()) return;

    this.updateMutation.mutate({
      payload: serializeSprintViewPayload(this.settings(), this.filters()),
    });
  }

  onViewCreated(view: View) {
    this.activeViewId.set(view.id);
  }

  onViewDeleted() {
    this.activeViewId.set(null);
  }
}
