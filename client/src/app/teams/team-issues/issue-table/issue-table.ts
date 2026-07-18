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
} from '../../../libs/queries';
import { IssueMutation } from '../../../libs/mutations';
import { Issue, IssueFilter, UpdateIssueRequest } from '../../../libs/types';
import {
  buildIssueGroups,
  filterIssues,
  generateLexicographicalOrder,
  groupingFieldUpdates,
  IssueGroupingRefs,
  sortIssues,
} from '../../../libs/utils';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { IssueTableRow } from './issue-table-row';
import { ColumnResize } from './column-resize';
import { EmptyState } from '../../../libs/ui/empty-state/empty-state';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';

// The table renders as a sequence of blocks: collapsible group headers and
// per-group issue lists (each an independent, connected drop list).
type TableBlock =
  | { kind: 'header'; key: string; level: number; label: string; count: number }
  | {
      kind: 'issues';
      key: string;
      issues: Issue[];
      fieldUpdates: Partial<UpdateIssueRequest>;
    };

@Component({
  selector: 'vel-issue-table',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmTableImports,
    HlmSkeletonImports,
    IssueTableRow,
    ColumnResize,
    EmptyState,
    NewIssueDialog,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
  ],
  templateUrl: './issue-table.html',
  styleUrl: './issue-table.css',
  viewProviders: [
    provideIcons({ lucideChevronRight, lucideInbox, lucidePlus }),
  ],
})
export class IssueTable {
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);
  readonly issues = input<Issue[] | undefined>(undefined);

  readonly columnsChange = output<IssueColumnConfig[]>();

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly issueMutationService = inject(IssueMutation);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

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
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly projects = this.projectsQuery.data;

  readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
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

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled:
      this.issues() === undefined &&
      this.workspaceId() !== undefined &&
      this.teamId() !== undefined,
  }));
  readonly teamIssues = this.issueQuery.data;
  readonly sourceIssues = computed(() => this.issues() ?? this.teamIssues());

  // Local working copy of the columns so resizes update widths immediately;
  // resets whenever the persisted settings change (reorder / visibility).
  readonly columns = linkedSignal(() => this.settings().tableColumns);
  readonly visibleColumns = computed(() =>
    this.columns().filter((column) => column.visible),
  );

  private readonly collapsed = signal<Set<string>>(new Set());

  readonly isPending = computed(
    () =>
      (this.issues() === undefined && this.issueQuery.isPending()) ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending(),
  );

  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];
  protected readonly inboxIcon = lucideInbox;

  private readonly processedIssues = computed(() => {
    const source = this.sourceIssues();
    if (!source) return [];

    const filtered = filterIssues(source, this.filters());

    const term = this.search().trim().toLowerCase();
    const searched =
      term === ''
        ? filtered
        : filtered.filter(
            (issue) =>
              issue.title.toLowerCase().includes(term) ||
              issue.issueKey.toLowerCase().includes(term),
          );

    const settings = this.settings();
    return sortIssues(
      searched,
      settings.sortField,
      settings.sortDirection,
      this.groupingRefs(),
    );
  });

  readonly isEmpty = computed(() => this.processedIssues().length === 0);

  // Within-group drag reorder only applies with the manual sort (it writes
  // `order`); other sorts keep cross-group drags (field changes) only.
  readonly isManualSort = computed(() => this.settings().sortField === 'manual');

  readonly blocks = computed<TableBlock[]>(() => {
    const issues = this.processedIssues();
    const { grouping, subGrouping } = this.settings();

    if (grouping === 'none') {
      return [{ kind: 'issues', key: 'all', issues, fieldUpdates: {} }];
    }

    const groups = buildIssueGroups(
      issues,
      grouping,
      subGrouping,
      this.groupingRefs(),
    );

    const collapsed = this.collapsed();
    const blocks: TableBlock[] = [];

    for (const group of groups) {
      const groupKey = `g:${group.id}`;
      const groupFields = groupingFieldUpdates(grouping, group);
      blocks.push({
        kind: 'header',
        key: groupKey,
        level: 0,
        label: group.label,
        count: group.issues.length,
      });
      if (collapsed.has(groupKey)) continue;

      if (group.children.length > 0) {
        for (const child of group.children) {
          const childKey = `${groupKey}/${child.id}`;
          blocks.push({
            kind: 'header',
            key: childKey,
            level: 1,
            label: child.label,
            count: child.issues.length,
          });
          if (collapsed.has(childKey)) continue;

          blocks.push({
            kind: 'issues',
            key: `${childKey}:issues`,
            issues: child.issues,
            fieldUpdates: {
              ...groupFields,
              ...groupingFieldUpdates(subGrouping, child),
            },
          });
        }
      } else {
        blocks.push({
          kind: 'issues',
          key: `${groupKey}:issues`,
          issues: group.issues,
          fieldUpdates: groupFields,
        });
      }
    }

    return blocks;
  });

  private readonly reorderMutation = injectMutation(() => ({
    ...this.issueMutationService.reorder(this.workspaceId() ?? '', this.teamId()),
  }));

  onDrop(event: CdkDragDrop<Issue[]>, fieldUpdates: Partial<UpdateIssueRequest>) {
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

  blockTrackKey(block: TableBlock) {
    return block.key;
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
