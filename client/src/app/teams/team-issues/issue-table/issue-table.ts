import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  IssueQuery,
  PriorityLevelQuery,
  StatusQuery,
  UserQuery,
} from '../../../libs/queries';
import { Issue, IssueFilter } from '../../../libs/types';
import { buildIssueGroups, filterIssues } from '../../../libs/utils';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { IssueTableRow } from './issue-table-row';
import { ColumnResize } from './column-resize';

type TableRow =
  | { kind: 'group'; key: string; level: number; label: string; count: number }
  | { kind: 'issue'; issue: Issue };

@Component({
  selector: 'vel-issue-table',
  imports: [
    NgIcon,
    HlmTableImports,
    HlmSkeletonImports,
    IssueTableRow,
    ColumnResize,
  ],
  templateUrl: './issue-table.html',
  styleUrl: './issue-table.css',
  viewProviders: [provideIcons({ lucideChevronRight })],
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
  private readonly issueQueryService = inject(IssueQuery);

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

  private readonly processedIssues = computed(() => {
    const source = this.sourceIssues();
    if (!source) return [];

    const filtered = filterIssues(source, this.filters());

    const term = this.search().trim().toLowerCase();
    if (term === '') return filtered;

    return filtered.filter(
      (issue) =>
        issue.title.toLowerCase().includes(term) ||
        issue.issueKey.toLowerCase().includes(term),
    );
  });

  readonly rows = computed<TableRow[]>(() => {
    const issues = this.processedIssues();
    const { grouping, subGrouping } = this.settings();

    if (grouping === 'none') {
      return issues.map((issue) => ({ kind: 'issue', issue }) as TableRow);
    }

    const groups = buildIssueGroups(issues, grouping, subGrouping, {
      statuses: this.statuses() ?? [],
      priorityLevels: this.priorityLevels() ?? [],
      members: this.members() ?? [],
    });

    const collapsed = this.collapsed();
    const rows: TableRow[] = [];

    for (const group of groups) {
      const groupKey = `g:${group.id}`;
      rows.push({
        kind: 'group',
        key: groupKey,
        level: 0,
        label: group.label,
        count: group.issues.length,
      });
      if (collapsed.has(groupKey)) continue;

      if (group.children.length > 0) {
        for (const child of group.children) {
          const childKey = `${groupKey}/${child.id}`;
          rows.push({
            kind: 'group',
            key: childKey,
            level: 1,
            label: child.label,
            count: child.issues.length,
          });
          if (collapsed.has(childKey)) continue;

          for (const issue of child.issues) {
            rows.push({ kind: 'issue', issue });
          }
        }
      } else {
        for (const issue of group.issues) {
          rows.push({ kind: 'issue', issue });
        }
      }
    }

    return rows;
  });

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

  rowTrackKey(row: TableRow) {
    return row.kind === 'group' ? row.key : `i:${row.issue.id}`;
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
