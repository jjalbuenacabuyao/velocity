import { Component, computed, inject, input } from '@angular/core';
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
  AccordionContent,
  AccordionGroup,
  AccordionPanel,
  AccordionTrigger,
} from '@angular/aria/accordion';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideInbox, lucidePlus } from '@ng-icons/lucide';
import { EmptyState } from '../../../libs/ui/empty-state/empty-state';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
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
  filterIssues,
  generateLexicographicalOrder,
  groupIssues,
  groupingFieldUpdates,
  IssueGroupingRefs,
  IssueGroupNode,
  sortIssues,
} from '../../../libs/utils';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { IssueRow } from '../issue-row/issue-row';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { params } from '@signality/core';
import { toast } from '@spartan-ng/brain/sonner';

type IssueGroupItem = IssueGroupNode & {
  children: IssueGroupItem[];
  // Field changes applied when an issue is dropped into this (leaf) group.
  fieldUpdates: Partial<UpdateIssueRequest>;
};

@Component({
  selector: 'vel-issue-group',
  imports: [
    AccordionGroup,
    AccordionTrigger,
    AccordionPanel,
    AccordionContent,
    NgIcon,
    HlmButtonImports,
    HlmSkeletonImports,
    IssueRow,
    NewIssueDialog,
    EmptyState,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
  ],
  templateUrl: './issue-group.html',
  styleUrl: './issue-group.css',
  viewProviders: [
    provideIcons({ lucideChevronRight, lucidePlus, lucideInbox }),
  ],
})
export class IssueGroup {
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);
  readonly issues = input<Issue[] | undefined>(undefined);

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

  readonly issueGroups = computed(() => {
    const teamIssues = this.sourceIssues();
    if (!teamIssues) return [];

    const rawIssues = filterIssues(teamIssues, this.filters());

    const searchTerm = this.search().trim().toLowerCase();
    const filtered =
      searchTerm === ''
        ? rawIssues
        : rawIssues.filter(
            (issue) =>
              issue.title.toLowerCase().includes(searchTerm) ||
              issue.issueKey.toLowerCase().includes(searchTerm),
          );

    const settings = this.settings();
    const refs = this.groupingRefs();
    const issues = sortIssues(
      filtered,
      settings.sortField,
      settings.sortDirection,
      refs,
    );

    const grouping = settings.grouping;
    if (grouping === 'none') {
      if (issues.length === 0) return [];

      return [
        {
          id: 'all',
          label: 'Issues',
          grouping,
          issues,
          children: [],
          defaultStatusId: null,
          defaultPriorityLevelId: null,
          defaultAssigneeId: null,
          defaultProjectId: null,
          defaultSprintId: null,
          fieldUpdates: {},
        },
      ];
    }

    const groups: IssueGroupItem[] = groupIssues(issues, grouping, refs).map(
      (group) => ({
        ...group,
        children: [],
        fieldUpdates: groupingFieldUpdates(grouping, group),
      }),
    );
    const subGrouping = settings.subGrouping;

    if (subGrouping === 'none' || subGrouping === grouping) return groups;

    return groups.map((group) => ({
      ...group,
      children: groupIssues(group.issues, subGrouping, refs).map((child) => ({
        ...child,
        children: [],
        fieldUpdates: {
          ...group.fieldUpdates,
          ...groupingFieldUpdates(subGrouping, child),
        },
      })),
    }));
  });

  private readonly reorderMutation = injectMutation(() => ({
    ...this.issueMutationService.reorder(this.workspaceId() ?? '', this.teamId()),
  }));

  // Within-group drag reorder only applies with the manual sort (it writes
  // `order`); other sorts keep cross-group drags (field changes) only.
  readonly isManualSort = computed(() => this.settings().sortField === 'manual');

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

  readonly isPending = computed(
    () =>
      (this.issues() === undefined && this.issueQuery.isPending()) ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending(),
  );

  protected readonly skeletonGroups = [0, 1, 2];
  protected readonly skeletonItemsPerGroup = [0, 1, 2];
  protected readonly inboxIcon = lucideInbox;
}
