import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { params, title } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import {
  injectMutation,
  injectQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown, lucidePlus, lucideSearch } from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import {
  BrnComboboxAnchor,
  BrnComboboxPopoverTrigger,
  BrnComboboxTrigger,
} from '@spartan-ng/brain/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { HlmResizableImports } from '@spartan-ng/helm/resizable';
import {
  IssueQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
  TeamQuery,
} from '../../libs/queries';
import { injectIssueRealtime, injectSprintRealtime } from '../../libs/realtime';
import { IssueRepo } from '../../libs/api/issue-repo';
import { SprintMutation } from '../../libs/mutations';
import { Issue, Sprint, SprintStatusType } from '../../libs/types';
import { SprintStatusSelection } from '../../libs/ui/sprint-status-selection/sprint-status-selection';
import {
  BreakpointService,
  buildIssueGroups,
  colorMapping,
  IssueGroupNode,
} from '../../libs/utils';
import { SprintPlanningIssueRow } from './sprint-planning-issue-row/sprint-planning-issue-row';
import { SprintPlanningViewSettings } from './sprint-planning-view-settings/sprint-planning-view-settings';
import {
  DEFAULT_SPRINT_PLANNING_FIELDS,
  normalizeSprintPlanningFields,
} from './sprint-planning-field-config';
import { NewIssueDialog } from '../../workspaces/new-issue-dialog/new-issue-dialog';

@Component({
  selector: 'vel-team-sprint-planning',
  imports: [
    NgIcon,
    RouterLink,
    RouterOutlet,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmProgressImports,
    HlmResizableImports,
    HlmComboboxImports,
    BrnComboboxAnchor,
    BrnComboboxPopoverTrigger,
    BrnComboboxTrigger,
    CdkDropList,
    CdkDrag,
    SprintPlanningIssueRow,
    SprintPlanningViewSettings,
    NewIssueDialog,
    SprintStatusSelection,
    NgIcon,
  ],
  templateUrl: './team-sprint-planning.html',
  styleUrl: './team-sprint-planning.css',
  providers: [provideIcons({ lucidePlus, lucideSearch, lucideChevronDown })],
  host: { class: 'flex h-full flex-col' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamSprintPlanning {
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly issueQueryService = inject(IssueQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly issueRepo = inject(IssueRepo);
  private readonly sprintMutationService = inject(SprintMutation);
  private readonly queryClient = inject(QueryClient);
  private readonly breakpoint = inject(BreakpointService);
  protected readonly isMobile = this.breakpoint.isMobile;

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  protected readonly teamId = computed(() => this.routeParams().teamId);

  readonly search = signal('');
  protected readonly colorMapping = colorMapping;

  readonly panelLayout = storage('velocity:sprint-planning-panel-layout', [
    57, 43,
  ]);
  readonly fieldConfig = storage(
    'velocity:sprint-planning-view-settings',
    DEFAULT_SPRINT_PLANNING_FIELDS,
    { mergeResolver: (stored) => normalizeSprintPlanningFields(stored) },
  );

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly issues = this.issueQuery.data;

  readonly sprintQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly sprints = this.sprintQuery.data;

  // Shares the `['teams', teamId]` cache the Team wrapper already populates, so
  // this only reads the team for the page title — no extra network call.
  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  private readonly team = this.teamQuery.data;

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;

    this.pageTitle.set(`${team.teamCode} | Sprint Planning`);
  });

  readonly sprintStatusQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly sprintStatuses = this.sprintStatusQuery.data;

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  readonly isPending = computed(
    () =>
      this.issueQuery.isPending() ||
      this.sprintQuery.isPending() ||
      this.sprintStatusQuery.isPending(),
  );

  // The sprint the user has manually picked via the sprint switcher, if any
  // (in-memory only — resets on navigation, like `search`).
  readonly selectedSprintId = signal<string | null>(null);

  // Plannable sprints are Active (preferred, since it's the one actually
  // running) or Draft (available for planning ahead before activation) —
  // Done sprints are excluded entirely. Sorted with Active sprints first,
  // then by start date/createdAt within each group.
  readonly plannableSprints = computed<Sprint[]>(() => {
    const sprints = this.sprints();
    const statuses = this.sprintStatuses();
    if (!sprints || !statuses) return [];

    const plannableStatusRanks = new Map<string, number>(
      statuses
        .filter(
          (status) =>
            status.sprintStatusType === SprintStatusType.Active ||
            status.sprintStatusType === SprintStatusType.Draft,
        )
        .map((status) => [status.id, status.sprintStatusType]),
    );

    return sprints
      .filter(
        (sprint) =>
          sprint.sprintStatusId !== null &&
          plannableStatusRanks.has(sprint.sprintStatusId),
      )
      .sort((a, b) => {
        // SprintStatusType.Active (1) outranks Draft (0).
        const rankDiff =
          plannableStatusRanks.get(b.sprintStatusId!)! -
          plannableStatusRanks.get(a.sprintStatusId!)!;
        if (rankDiff !== 0) return rankDiff;

        if (a.startDate !== null && b.startDate !== null) {
          const diff =
            DateTime.fromISO(a.startDate).toMillis() -
            DateTime.fromISO(b.startDate).toMillis();
          if (diff !== 0) return diff;
        } else if (a.startDate !== null) {
          return -1;
        } else if (b.startDate !== null) {
          return 1;
        }

        return (
          DateTime.fromISO(a.createdAt).toMillis() -
          DateTime.fromISO(b.createdAt).toMillis()
        );
      });
  });

  // The manually selected sprint if it's still plannable, otherwise the
  // best automatic pick (first of `plannableSprints`).
  readonly activeSprint = computed<Sprint | null>(() => {
    const plannable = this.plannableSprints();
    const selectedId = this.selectedSprintId();

    if (selectedId) {
      const selected = plannable.find((sprint) => sprint.id === selectedId);
      if (selected) return selected;
    }

    return plannable[0] ?? null;
  });

  private readonly filteredIssues = computed(() => {
    const issues = this.issues() ?? [];
    const term = this.search().trim().toLowerCase();
    if (term === '') return issues;

    return issues.filter(
      (issue) =>
        issue.title.toLowerCase().includes(term) ||
        issue.issueKey.toLowerCase().includes(term),
    );
  });

  readonly backlogIssues = computed(() =>
    this.filteredIssues().filter((issue) => issue.sprintId === null),
  );

  readonly sprintIssues = computed(() => {
    const active = this.activeSprint();
    if (!active) return [];

    return this.filteredIssues().filter(
      (issue) => issue.sprintId === active.id,
    );
  });

  readonly backlogGroups = computed<IssueGroupNode[]>(() =>
    buildIssueGroups(this.backlogIssues(), 'status', 'none', {
      statuses: this.statuses() ?? [],
      priorityLevels: [],
      members: [],
    }),
  );

  readonly dateRangeLabel = computed(() => {
    const sprint = this.activeSprint();
    if (!sprint) return '';

    const format = (date: string) => DateTime.fromISO(date).toFormat('MMM d');

    if (sprint.startDate && sprint.endDate) {
      return `${format(sprint.startDate)} – ${format(sprint.endDate)}`;
    }
    if (sprint.startDate) return `From ${format(sprint.startDate)}`;
    if (sprint.endDate) return `Until ${format(sprint.endDate)}`;

    return '';
  });

  readonly timeElapsedPct = computed(() => {
    const sprint = this.activeSprint();
    if (!sprint?.startDate || !sprint.endDate) return 0;

    const start = DateTime.fromISO(sprint.startDate);
    const end = DateTime.fromISO(sprint.endDate);
    const total = end.diff(start).as('milliseconds');
    if (total <= 0) return 0;

    const elapsed = DateTime.now().diff(start).as('milliseconds');
    return Math.max(0, Math.min(100, Math.round((elapsed / total) * 100)));
  });

  readonly capacityUsed = computed(() =>
    this.sprintIssues().reduce(
      (sum, issue) => sum + (issue.storyPoints ?? 0),
      0,
    ),
  );

  readonly capacityPct = computed(() => {
    const sprint = this.activeSprint();
    if (!sprint?.capacity) return 0;

    return Math.max(
      0,
      Math.min(100, Math.round((this.capacityUsed() / sprint.capacity) * 100)),
    );
  });

  updateSearch(value: string) {
    this.search.set(value);
  }

  selectSprint(sprint: Sprint | null | undefined) {
    this.selectedSprintId.set(sprint?.id ?? null);
  }

  private readonly activeSprintId = computed(() => this.activeSprint()?.id ?? '');

  readonly sprintStatusMutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
      this.activeSprintId(),
    ),
  }));

  onSprintStatusChange(sprintStatusId: string) {
    const active = this.activeSprint();
    // The select echoes its current value when the active sprint (re)binds;
    // skip the no-op to avoid a mutate loop (see sprint-status-cell).
    if (!active || active.sprintStatusId === sprintStatusId) return;

    this.sprintStatusMutation.mutate({ sprintStatusId });
  }

  protected readonly sprintToString = (sprint: Sprint) => sprint.title;
  protected readonly isSprintEqual = (
    itemValue: Sprint,
    selectedValue: Sprint | null | undefined,
  ) => itemValue.id === selectedValue?.id;

  dotColorClass(group: IssueGroupNode): string {
    const status = (this.statuses() ?? []).find(
      (s) => s.id === group.defaultStatusId,
    );
    return this.colorMapping[status?.color ?? 'gray'];
  }

  onDropToBacklog(event: CdkDragDrop<Issue[]>) {
    this.handleDrop(event, null);
  }

  onDropToSprint(event: CdkDragDrop<Issue[]>) {
    const active = this.activeSprint();
    if (!active) return;
    this.handleDrop(event, active.id);
  }

  private handleDrop(
    event: CdkDragDrop<Issue[]>,
    targetSprintId: string | null,
  ) {
    if (event.previousContainer === event.container) return;

    const issue = event.item.data as Issue;
    void this.moveIssue(issue, targetSprintId);
  }

  private async moveIssue(issue: Issue, sprintId: string | null) {
    if (issue.sprintId === sprintId) return;

    const workspaceId = this.workspaceId();
    if (!workspaceId) return;

    const queryKey = this.issueQueryService.keys.teamIssues(
      this.teamId() ?? '',
    );
    const previous = this.queryClient.getQueryData<Issue[]>(queryKey);

    this.queryClient.setQueryData<Issue[]>(queryKey, (issues) =>
      issues?.map((i) => (i.id === issue.id ? { ...i, sprintId } : i)),
    );

    try {
      await this.issueRepo.updateIssue(workspaceId, issue.id, { sprintId });
    } catch {
      if (previous) this.queryClient.setQueryData(queryKey, previous);
    } finally {
      void this.queryClient.invalidateQueries({ queryKey: ['issue'] });
    }
  }
}
