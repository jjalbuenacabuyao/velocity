import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleDashed,
  lucideCopy,
  lucideOctagonMinus,
  lucideOctagonX,
  lucideX,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueMutation } from '@core/mutations';
import { IssueQuery, StatusQuery } from '@core/queries';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import {
  Issue,
  StatusType,
  UpdateIssueDependenciesRequest,
} from '@_shared/types';
import { colorTextMapping, statusIconMapping } from '@_shared/utils';
import { LinkIssuePopover } from './link-issue-popover/link-issue-popover';

@Component({
  selector: 'vel-issue-relations',
  imports: [
    RouterLink,
    NgIcon,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LinkIssuePopover,
  ],
  templateUrl: './issue-relations.html',
  viewProviders: [
    provideIcons({
      lucideCopy,
      lucideOctagonX,
      lucideOctagonMinus,
      lucideX,
    }),
  ],
})
export class IssueRelations {
  readonly issue = input.required<Issue>();

  private issueMutationService = inject(IssueMutation);
  private issueQueryService = inject(IssueQuery);
  private statusQueryService = inject(StatusQuery);

  private readonly permissions = injectTeamPermissions(
    () => this.issue().teamId,
  );
  protected readonly canEditDependencies = this.permissions.canEditDependencies;

  private readonly workspaceId = computed(() => this.issue().workspaceId);
  private readonly issueId = computed(() => this.issue().id);

  // What blocks an issue may be its original too.
  protected readonly originalExcludeIds = computed(() => {
    const { id, duplicateOfId } = this.issue();
    return duplicateOfId ? [id, duplicateOfId] : [id];
  });

  protected readonly relationOptions = computed(() => [
    { id: 'blockedBy', label: 'Blocked by' },
    { id: 'blocking', label: 'Blocking' },
    {
      id: 'duplicateOf',
      label: 'Duplicate of',
      excludeIds: this.originalExcludeIds(),
    },
  ]);

  private statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
  }));

  private readonly statusMap = computed(
    () => new Map((this.statusQuery.data() ?? []).map((s) => [s.id, s])),
  );

  protected statusIcon(statusId: string) {
    const status = this.statusMap().get(statusId);
    return status
      ? (statusIconMapping[status.statusType] ?? lucideCircleDashed)
      : lucideCircleDashed;
  }

  protected statusColorClass(statusId: string) {
    const status = this.statusMap().get(statusId);
    return (
      colorTextMapping[status?.color ?? 'gray'] ?? colorTextMapping['gray']
    );
  }

  readonly dependencyMutation = injectMutation(() => ({
    ...this.issueMutationService.updateDependencies(
      this.workspaceId(),
      this.issueId(),
    ),
  }));

  readonly blockedByQuery = injectQuery(() => ({
    ...this.issueQueryService.getBlockedByIssues(
      this.workspaceId(),
      this.issueId(),
    ),
  }));
  readonly blockedByIssues = computed(() => this.blockedByQuery.data() ?? []);

  readonly blockingQuery = injectQuery(() => ({
    ...this.issueQueryService.getBlockingIssues(
      this.workspaceId(),
      this.issueId(),
    ),
  }));
  readonly blockingIssues = computed(() => this.blockingQuery.data() ?? []);

  private readonly duplicateOfQuery = injectQuery(() => ({
    ...this.issueQueryService.getDuplicateOf(
      this.workspaceId(),
      this.issueId(),
    ),
  }));

  private readonly duplicatesQuery = injectQuery(() => ({
    ...this.issueQueryService.getDuplicates(this.workspaceId(), this.issueId()),
  }));

  protected readonly needsOriginal = computed(
    () =>
      !this.issue().duplicateOfId &&
      this.statusMap().get(this.issue().statusId)?.statusType ===
        StatusType.Duplicate,
  );

  // The server lists it only for those who may see it.
  protected readonly hasHiddenOriginal = computed(
    () =>
      !!this.issue().duplicateOfId &&
      this.duplicateOfQuery.isSuccess() &&
      !this.duplicateOfQuery.isFetching() &&
      this.duplicateOfQuery.data().length === 0,
  );

  protected readonly sections = computed(() => [
    {
      id: 'duplicateOf',
      label: 'Duplicate of',
      icon: 'lucideCopy',
      iconClass: 'text-muted-foreground',
      isPending: false,
      issues: this.duplicateOfQuery.data() ?? [],
      removeLabel: 'Remove the link to the original',
      remove: () => this.updateDependencies({ duplicateOfId: null }),
    },
    {
      id: 'blockedBy',
      label: 'Blocked by',
      icon: 'lucideOctagonX',
      iconClass: 'text-amber-500',
      isPending: this.blockedByQuery.isPending(),
      issues: this.blockedByIssues(),
      removeLabel: 'Remove blocker',
      remove: (issueId: string) => this.removeBlockedBy(issueId),
    },
    {
      id: 'blocking',
      label: 'Blocking',
      icon: 'lucideOctagonMinus',
      iconClass: 'text-muted-foreground',
      isPending: this.blockingQuery.isPending(),
      issues: this.blockingIssues(),
      removeLabel: 'Remove',
      remove: (issueId: string) => this.removeBlocking(issueId),
    },
    {
      id: 'duplicates',
      label: 'Duplicates',
      icon: 'lucideCopy',
      iconClass: 'text-muted-foreground',
      isPending: false,
      issues: this.duplicatesQuery.data() ?? [],
      // The link is the duplicate's to remove.
      removeLabel: null,
      remove: null,
    },
  ]);

  readonly hasNoRelations = computed(
    () =>
      !this.needsOriginal() &&
      !this.hasHiddenOriginal() &&
      this.sections().every(
        ({ isPending, issues }) => !isPending && issues.length === 0,
      ),
  );

  readonly excludeIds = computed(() => [
    this.issue().id,
    ...this.issue().blockedByIssueIds,
    ...this.issue().blockingIssueIds,
  ]);

  protected readonly skeletonRows = [0, 1];

  onDependencyPicked({
    issue,
    relationId,
  }: {
    issue: Issue;
    relationId: string | null;
  }) {
    if (relationId === 'duplicateOf') {
      this.linkOriginal(issue);
    } else if (relationId === 'blocking') {
      this.addBlocking(issue);
    } else {
      this.addBlockedBy(issue);
    }
  }

  protected linkOriginal(original: Issue) {
    this.updateDependencies({ duplicateOfId: original.id });
  }

  addBlockedBy(picked: Issue) {
    this.updateDependencies({
      blockedByIssueIds: [...this.issue().blockedByIssueIds, picked.id],
    });
  }

  removeBlockedBy(issueId: string) {
    this.updateDependencies({
      blockedByIssueIds: this.issue().blockedByIssueIds.filter(
        (id) => id !== issueId,
      ),
    });
  }

  addBlocking(picked: Issue) {
    this.updateDependencies({
      blockingIssueIds: [...this.issue().blockingIssueIds, picked.id],
    });
  }

  removeBlocking(issueId: string) {
    this.updateDependencies({
      blockingIssueIds: this.issue().blockingIssueIds.filter(
        (id) => id !== issueId,
      ),
    });
  }

  protected issueRoute(issue: Issue) {
    return [
      '/workspaces',
      issue.workspaceId,
      'teams',
      issue.teamId,
      'issues',
      issue.id,
    ];
  }

  private updateDependencies(req: UpdateIssueDependenciesRequest) {
    this.dependencyMutation.mutate(req);
  }
}
