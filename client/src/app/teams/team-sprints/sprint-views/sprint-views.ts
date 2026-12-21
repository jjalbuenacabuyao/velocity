import {
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { CdkContextMenuTrigger } from '@angular/cdk/menu';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLock, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';
import { CurrentUserQuery, TeamQuery, ViewQuery } from '@core/queries';
import { ViewMutation } from '@core/mutations';
import { IssueFilter, View } from '@_shared/types';
import { areIssueFiltersEqual } from '@_shared/utils';
import { RenameViewDialog } from '@_shared/ui-widgets/rename-view-dialog/rename-view-dialog';
import { DeleteViewAlertDialog } from '@_shared/ui-widgets/delete-view-alert-dialog/delete-view-alert-dialog';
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
import { injectPageTitle } from '@core/navigation/page-title';
import { injectViewAutoSave } from '../../view-auto-save';

@Component({
  selector: 'vel-sprint-views',
  imports: [
    NgIcon,
    CdkContextMenuTrigger,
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
  viewProviders: [provideIcons({ lucideLock, lucidePlus })],
})
export class SprintViews {
  private readonly viewQueryService = inject(ViewQuery);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly viewMutationService = inject(ViewMutation);
  private readonly currentUserQueryService = inject(CurrentUserQuery);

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

  readonly meQuery = injectQuery(() => this.currentUserQueryService.getMe());
  private readonly currentUserId = computed(
    () => this.meQuery.data()?.id ?? null,
  );

  readonly activeView = computed(() => {
    const id = this.activeViewId();
    if (id === null) return null;

    return (this.views() ?? []).find((view) => view.id === id) ?? null;
  });

  canEditView(view: View): boolean {
    return view.createdById === this.currentUserId();
  }

  readonly canEditActiveView = computed(() => {
    const view = this.activeView();
    return !!view && view.createdById === this.currentUserId();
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

  private readonly syncPageTitle = injectPageTitle(() => {
    const team = this.team();

    return team && `${team.teamCode} | Sprints`;
  });

  constructor() {
    injectViewAutoSave(
      () =>
        `${this.activeViewId()} ${serializeSprintViewPayload(this.settings(), this.filters())}`,
      () => this.isModified() && this.canEditActiveView(),
      () => this.updateActiveView(),
    );
  }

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

  async onViewDeleting(view: View, deletion: Promise<unknown>) {
    try {
      await deletion;
    } catch {
      return; // The mutation says why and puts the view back.
    }
    if (this.activeViewId() === view.id) this.activeViewId.set(null);
  }
}
