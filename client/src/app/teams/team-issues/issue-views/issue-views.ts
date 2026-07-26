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
import { CdkContextMenuTrigger } from '@angular/cdk/menu';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLock, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';
import { CurrentUserQuery, ViewQuery } from '@core/queries';
import { ViewMutation } from '@core/mutations';
import { IssueFilter, View } from '@_shared/types';
import { areIssueFiltersEqual } from '@_shared/utils';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import {
  areIssueViewSettingsEqual,
  IssueViewPayload,
  parseIssueViewPayload,
  serializeIssueViewPayload,
} from './issue-view-payload';
import { SaveViewDialog } from './save-view-dialog/save-view-dialog';
import { RenameViewDialog } from '@_shared/ui-widgets/rename-view-dialog/rename-view-dialog';
import { DeleteViewAlertDialog } from '@_shared/ui-widgets/delete-view-alert-dialog/delete-view-alert-dialog';

@Component({
  selector: 'vel-issue-views',
  imports: [
    NgIcon,
    CdkContextMenuTrigger,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    SaveViewDialog,
    RenameViewDialog,
    DeleteViewAlertDialog,
  ],
  templateUrl: './issue-views.html',
  styleUrl: './issue-views.css',
  viewProviders: [provideIcons({ lucideLock, lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueViews {
  private readonly viewQueryService = inject(ViewQuery);
  private readonly viewMutationService = inject(ViewMutation);
  private readonly currentUserQueryService = inject(CurrentUserQuery);

  readonly settings = input.required<IssueViewSettings>();
  readonly filters = input.required<IssueFilter[]>();
  readonly activeViewId = model<string | null>(null);
  readonly applyView = output<IssueViewPayload>();
  // Explicit `null` = personal (team-less) views for the My Issues page; omit to
  // read the team from the route (team-scoped pages).
  readonly teamId = input<string | null | undefined>(undefined);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly effectiveTeamId = computed(() => {
    const teamId = this.teamId();
    return teamId === undefined ? (this.routeParams().teamId ?? null) : teamId;
  });

  readonly viewsQuery = injectQuery(() => {
    const workspaceId = this.workspaceId() ?? '';
    const teamId = this.effectiveTeamId();

    return {
      ...(teamId === null
        ? this.viewQueryService.getMyViews(workspaceId, 'issues')
        : this.viewQueryService.getTeamViews(workspaceId, teamId, 'issues')),
      enabled: this.workspaceId() !== undefined,
    };
  });
  readonly views = this.viewsQuery.data;

  readonly meQuery = injectQuery(() => this.currentUserQueryService.getMe());
  private readonly currentUserId = computed(() => this.meQuery.data()?.id ?? null);

  readonly activeView = computed(() => {
    const id = this.activeViewId();
    if (id === null) return null;

    return (this.views() ?? []).find((view) => view.id === id) ?? null;
  });

  // Only the creator may edit a view (rename/delete/auto-save). Private views are
  // only ever returned to their creator, so this check covers both cases.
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

    const payload = parseIssueViewPayload(view.payload);
    return (
      !areIssueFiltersEqual(payload.filters, this.filters()) ||
      !areIssueViewSettingsEqual(payload.settings, this.settings())
    );
  });

  readonly updateMutation = injectMutation(() => ({
    ...this.viewMutationService.update(
      this.workspaceId() ?? '',
      this.effectiveTeamId(),
      'issues',
      this.activeViewId() ?? '',
    ),
  }));

  // Auto-save the active view whenever its filters/settings change, so there is no
  // explicit "Update view" step. Debounced to coalesce rapid changes (e.g. column
  // reorders). Terminates cleanly: the mutation optimistically rewrites the cached
  // payload, flipping `isModified` back to false.
  private saveTimer?: ReturnType<typeof setTimeout>;
  private readonly autoSaveActiveView = effect(() => {
    const dirty = this.isModified();
    const canEdit = this.canEditActiveView();
    if (!dirty || !canEdit) return;

    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.updateActiveView(), 400);
  });

  selectAllIssues() {
    this.activeViewId.set(null);
    this.applyView.emit({
      settings: DEFAULT_ISSUE_VIEW_SETTINGS,
      filters: [],
    });
  }

  selectView(view: View) {
    this.activeViewId.set(view.id);
    this.applyView.emit(parseIssueViewPayload(view.payload));
  }

  updateActiveView() {
    if (!this.activeView()) return;

    this.updateMutation.mutate({
      payload: serializeIssueViewPayload(this.settings(), this.filters()),
    });
  }

  onViewCreated(view: View) {
    this.activeViewId.set(view.id);
  }

  onViewDeleted() {
    this.activeViewId.set(null);
  }
}
