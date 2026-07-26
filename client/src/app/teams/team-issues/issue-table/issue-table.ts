import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideInbox, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { toast } from '@spartan-ng/brain/sonner';
import {
  IssueQuery,
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  StatusQuery,
  TagQuery,
  UserQuery,
} from '@core/queries';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import { IssueMutation } from '@core/mutations';
import { Issue, IssueFilter, UpdateIssueRequest } from '@_shared/types';
import {
  generateLexicographicalOrder,
  getGroupOptionsFromCounts,
  GroupOption,
  groupingFieldUpdates,
  groupingToFilterField,
  IssueGroupingRefs,
  withGroupFilter,
} from '@_shared/utils';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { IssueTableRow } from './issue-table-row';
import { IssueTableRowCells } from './issue-table-row-cells';
import { ColumnResize } from './column-resize';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import {
  IssueGroupFeed,
  IssueListScope,
} from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssueGroupSummary } from '@_shared/ui-widgets/issue-group-summary/issue-group-summary';
import { LoadMoreObserver } from '@_shared/ui-widgets/load-more-observer/load-more-observer';
import { VirtualScrollLoadMore } from '@_shared/ui-widgets/virtual-scroll-load-more/virtual-scroll-load-more';

@Component({
  selector: 'vel-issue-table',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmTableImports,
    HlmSkeletonImports,
    IssueTableRow,
    IssueTableRowCells,
    ColumnResize,
    EmptyState,
    NewIssueDialog,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    IssueGroupFeed,
    IssueGroupSummary,
    LoadMoreObserver,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    VirtualScrollLoadMore,
  ],
  templateUrl: './issue-table.html',
  styleUrl: './issue-table.css',
  viewProviders: [
    provideIcons({ lucideChevronRight, lucideInbox, lucidePlus }),
  ],
})
export class IssueTable {
  // Not .required(): summaryQuery's injectQuery factory below runs once
  // synchronously during construction, before Angular applies input
  // bindings — reading a required() input at that point throws NG0950.
  // `undefined` doubles as "not ready yet" (summaryQuery stays disabled).
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);

  readonly columnsChange = output<IssueColumnConfig[]>();

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly issueMutationService = inject(IssueMutation);

  private readonly routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  private readonly scopedTeamId = computed(() => {
    const feedScope = this.feedScope();
    return feedScope?.kind === 'team' ? feedScope.teamId : undefined;
  });

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  readonly membersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly members = this.membersQuery.data;

  readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId() ?? '',
      this.scopedTeamId() ?? '',
    ),
    enabled:
      this.workspaceId() !== undefined && this.scopedTeamId() !== undefined,
  }));
  readonly projects = this.projectsQuery.data;

  readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.scopedTeamId() ?? '',
    ),
    enabled:
      this.workspaceId() !== undefined && this.scopedTeamId() !== undefined,
  }));
  readonly sprints = this.sprintsQuery.data;

  readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly tags = this.tagsQuery.data;

  private readonly groupingRefs = computed<IssueGroupingRefs>(() => ({
    statuses: this.statuses() ?? [],
    priorityLevels: this.priorityLevels() ?? [],
    members: this.members() ?? [],
    projects: this.projects() ?? [],
    sprints: this.sprints() ?? [],
    tags: this.tags() ?? [],
  }));

  private readonly summaryParams = computed<IssueSummaryQueryParams>(() => ({
    filters: this.filters(),
    search: this.search(),
    groupBy: this.settings().grouping,
  }));

  readonly summaryQuery = injectQuery(() => {
    const feedScope = this.feedScope();
    const workspaceId = this.workspaceId() ?? '';
    const summaryParams = this.summaryParams();
    const enabled =
      feedScope !== undefined &&
      this.workspaceId() !== undefined &&
      this.settings().grouping !== 'none';

    if (!feedScope) {
      return {
        ...this.issueQueryService.teamIssuesSummary(
          workspaceId,
          '',
          summaryParams,
        ),
        enabled: false,
      };
    }

    switch (feedScope.kind) {
      case 'team':
        return {
          ...this.issueQueryService.teamIssuesSummary(
            workspaceId,
            feedScope.teamId,
            summaryParams,
          ),
          enabled,
        };
      case 'project':
        return {
          ...this.issueQueryService.projectIssuesSummary(
            workspaceId,
            feedScope.projectId,
            summaryParams,
          ),
          enabled,
        };
      case 'me':
        return {
          ...this.issueQueryService.myIssuesSummary(workspaceId, summaryParams),
          enabled,
        };
    }
  });

  readonly groupOptions = computed<GroupOption[]>(() => {
    const grouping = this.settings().grouping;
    if (grouping === 'none') return [];

    const counts: Record<string, number> = {};
    for (const group of this.summaryQuery.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }

    return getGroupOptionsFromCounts(grouping, this.groupingRefs(), counts);
  });

  readonly groupFilterField = computed(() =>
    groupingToFilterField(this.settings().grouping),
  );

  // Local working copy of the columns so resizes update widths immediately;
  // resets whenever the persisted settings change (reorder / visibility).
  readonly columns = linkedSignal(() => this.settings().tableColumns);
  readonly visibleColumns = computed(() =>
    this.columns().filter((column) => column.visible),
  );
  // The virtualized body abandons native <table> layout (see
  // issue-table-row-cells.ts), so header and body are sized to this shared
  // total explicitly to keep their one horizontal scrollbar in lockstep.
  readonly totalColumnsWidth = computed(() =>
    this.visibleColumns().reduce((sum, column) => sum + column.width, 0),
  );

  private readonly collapsed = signal<Set<string>>(new Set());

  readonly isPending = computed(
    () =>
      this.workspaceId() === undefined ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      (this.settings().grouping !== 'none' && this.summaryQuery.isPending()),
  );

  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];
  protected readonly feedSkeletonRows = [0, 1, 2];
  protected readonly inboxIcon = lucideInbox;

  // Within-group drag reorder only applies with the manual sort (it writes
  // `order`); other sorts keep cross-group drags (field changes) only.
  readonly isManualSort = computed(
    () => this.settings().sortField === 'manual',
  );

  readonly subFilterField = computed(() =>
    groupingToFilterField(this.settings().subGrouping),
  );

  // Base filters + the primary group's own predicate — the scope a sub-summary
  // and each sub-group feed run within.
  subScopedFilters(group: GroupOption): IssueFilter[] {
    return withGroupFilter(this.filters(), this.groupFilterField()!, group.id);
  }

  // Sub-group options (ordered, with server counts) from one primary group's
  // sub-summary counts.
  subOptionsFor(counts: Record<string, number>): GroupOption[] {
    return getGroupOptionsFromCounts(
      this.settings().subGrouping,
      this.groupingRefs(),
      counts,
    );
  }

  fieldUpdatesFor(option: GroupOption) {
    return groupingFieldUpdates(this.settings().grouping, option);
  }

  subFieldUpdatesFor(
    parentFieldUpdates: Partial<UpdateIssueRequest>,
    subGroup: GroupOption,
  ) {
    return {
      ...parentFieldUpdates,
      ...groupingFieldUpdates(this.settings().subGrouping, subGroup),
    };
  }

  private readonly reorderMutation = injectMutation(() => ({
    ...this.issueMutationService.reorder(
      this.workspaceId() ?? '',
      this.scopedTeamId(),
    ),
  }));

  onDrop(
    event: CdkDragDrop<Issue[]>,
    fieldUpdates: Partial<UpdateIssueRequest>,
  ) {
    // Reordering within a group writes `order`, which only the Manual sort
    // respects. Under any other sort the list is sorting-disabled, so a
    // same-group drag can't reposition anything — tell the user why.
    if (event.previousContainer === event.container && !this.isManualSort()) {
      toast.info('Switch sorting to Manual to reorder issues.');
      return;
    }

    const dragged = event.item.data as Issue;
    const target = [...event.container.data];

    if (event.previousContainer === event.container) {
      if (event.previousIndex === event.currentIndex) return;
      moveItemInArray(target, event.previousIndex, event.currentIndex);
    } else {
      target.splice(event.currentIndex, 0, dragged);
    }

    const i = event.currentIndex;
    const order = generateLexicographicalOrder(
      target[i - 1]?.order ?? null,
      target[i + 1]?.order ?? null,
    );

    const req: UpdateIssueRequest =
      event.previousContainer === event.container
        ? { order }
        : { ...fieldUpdates, order };

    this.reorderMutation.mutate({ id: dragged.id, req });
  }

  trackIssueId(_index: number, issue: Issue) {
    return issue.id;
  }

  columnLabel(id: IssueColumnId) {
    return ISSUE_COLUMN_META.get(id)?.label ?? id;
  }

  columnMinWidth(id: IssueColumnId) {
    return ISSUE_COLUMN_META.get(id)?.minWidth ?? 64;
  }

  isCollapsed(key: string) {
    return this.collapsed().has(key);
  }

  toggleCollapse(key: string) {
    this.collapsed.update((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  resizeColumn(id: IssueColumnId, width: number) {
    this.columns.update((columns) =>
      columns.map((column) =>
        column.id === id ? { ...column, width } : column,
      ),
    );
  }

  persistColumn(id: IssueColumnId, width: number) {
    this.resizeColumn(id, width);
    this.columnsChange.emit(this.columns());
  }
}
