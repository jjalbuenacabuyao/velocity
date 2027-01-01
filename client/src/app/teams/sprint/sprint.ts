import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSlidersHorizontal } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmResizableImports } from '@spartan-ng/helm/resizable';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { toast } from '@spartan-ng/brain/sonner';
import { elementSize } from '@signality/core/elements';
import { storage } from '@signality/core/browser/storage';
import { SprintQuery, SprintStatusQuery } from '@core/queries';
import { SprintMutation } from '@core/mutations';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { injectPageTitle } from '@core/navigation/page-title';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import {
  SprintStatusChange,
  SprintStatusType,
  Thread,
  UpdateSprintRequest,
} from '@_shared/types';
import {
  apiErrorMessage,
  BreakpointService,
  sprintStageOf,
} from '@_shared/utils';
import { ActivityFeed } from '@_shared/ui-widgets/activity-feed/activity-feed';
import { Attachments } from '@_shared/ui-widgets/attachments/attachments';
import { DescriptionInput } from '@_shared/ui-widgets/description-input/description-input';
import { TitleInput } from '@_shared/ui-widgets/title-input/title-input';
import { NotFound } from '../../not-found/not-found';
import { SprintStatusDialogs } from '../team-sprint-planning/sprint-status-dialogs/sprint-status-dialogs';
import { SprintBurndown } from './sprint-burndown/sprint-burndown';
import { SprintIssues } from './sprint-issues/sprint-issues';
import { SprintProperties } from './sprint-properties/sprint-properties';

@Component({
  selector: 'vel-sprint',
  imports: [
    NgTemplateOutlet,
    NgIcon,
    HlmButtonImports,
    HlmIconImports,
    HlmResizableImports,
    HlmSheetImports,
    HlmSkeletonImports,
    ActivityFeed,
    Attachments,
    DescriptionInput,
    TitleInput,
    NotFound,
    SprintStatusDialogs,
    SprintBurndown,
    SprintIssues,
    SprintProperties,
  ],
  providers: [provideIcons({ lucideSlidersHorizontal })],
  templateUrl: './sprint.html',
  styleUrl: './sprint.css',
  host: {
    class: 'block h-full',
  },
})
export class SprintPage {
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);
  private readonly sprintMutationService = inject(SprintMutation);
  private readonly router = inject(Router);
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly realtimeIssues = injectIssueRealtime();

  private readonly permissions = injectTeamPermissions();
  protected readonly canManage = this.permissions.canManageSprints;
  protected readonly seesOwnIssuesOnly = this.permissions.seesOwnIssuesOnly;
  protected readonly isMobile = inject(BreakpointService).isMobile;

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  readonly sprintId = input.required<string>();

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId(),
      this.teamId(),
    ),
  }));

  protected readonly sprint = computed(() =>
    this.sprintsQuery.data()?.find((sprint) => sprint.id === this.sprintId()),
  );
  private readonly sprintStatusesQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId(),
    ),
  }));
  private readonly stage = computed(() =>
    sprintStageOf(
      this.sprintStatusesQuery.data() ?? [],
      this.sprint()?.sprintStatusId,
    ),
  );
  protected readonly canPlan = computed(
    () =>
      this.permissions.canPlanSprints() &&
      this.stage() !== undefined &&
      this.stage() !== SprintStatusType.Done,
  );
  protected readonly hasBurndown = computed(
    () =>
      this.permissions.canSeeReports() &&
      (this.stage() === SprintStatusType.Active ||
        this.stage() === SprintStatusType.Done),
  );
  // A list still being fetched may yet turn out to hold the sprint.
  protected readonly isLoading = computed(
    () => this.sprintsQuery.isPending() || this.sprintsQuery.isFetching(),
  );
  protected readonly thread = computed<Thread>(() => ({
    type: 'sprint',
    id: this.sprintId(),
  }));

  private readonly syncPageTitle = injectPageTitle(() => this.sprint()?.title);

  protected readonly panelLayout = storage(
    'velocity:issue-panel-layout',
    [70, 30],
  );

  private static readonly SIDEBAR_MIN_PX = 300;
  private static readonly SIDEBAR_MAX_PX = 380;

  private readonly resizeGroup =
    viewChild<ElementRef<HTMLElement>>('resizeGroup');
  private readonly groupSize = elementSize(this.resizeGroup);

  protected readonly sidebarMinSize = computed(() =>
    this.pxToPct(SprintPage.SIDEBAR_MIN_PX, 25),
  );
  protected readonly sidebarMaxSize = computed(() =>
    this.pxToPct(SprintPage.SIDEBAR_MAX_PX, 40),
  );

  protected readonly skeletonPropertyRows = [0, 1, 2, 3, 4];

  protected readonly changing = signal<SprintStatusChange | null>(null);

  private readonly updateMutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId(),
      this.teamId(),
      this.sprintId(),
    ),
  }));

  protected updateSprint(req: UpdateSprintRequest) {
    this.updateMutation.mutate(req, {
      onError: (error) => toast.error(apiErrorMessage(error)),
    });
  }

  protected leave() {
    this.router.navigate([
      '/workspaces',
      this.workspaceId(),
      'teams',
      this.teamId(),
      'sprints',
    ]);
  }

  private pxToPct(px: number, fallback: number) {
    const width = this.groupSize().width;
    return width > 0 ? Math.min(100, (px / width) * 100) : fallback;
  }
}
