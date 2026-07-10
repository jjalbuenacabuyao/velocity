import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideLock,
  lucidePlus,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';
import { ViewQuery } from '../../../libs/queries';
import { ViewMutation } from '../../../libs/mutations';
import { IssueFilter, View } from '../../../libs/types';
import { areIssueFiltersEqual } from '../../../libs/utils';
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
import { RenameViewDialog } from '../../../libs/ui/rename-view-dialog/rename-view-dialog';
import { DeleteViewAlertDialog } from '../../../libs/ui/delete-view-alert-dialog/delete-view-alert-dialog';

@Component({
  selector: 'vel-issue-views',
  imports: [
    NgIcon,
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
  viewProviders: [
    provideIcons({ lucideChevronDown, lucideLock, lucidePlus }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueViews {
  private readonly viewQueryService = inject(ViewQuery);
  private readonly viewMutationService = inject(ViewMutation);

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

  readonly activeView = computed(() => {
    const id = this.activeViewId();
    if (id === null) return null;

    return (this.views() ?? []).find((view) => view.id === id) ?? null;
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
