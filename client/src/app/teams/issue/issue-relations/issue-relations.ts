import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { params } from '@signality/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleDashed,
  lucideOctagonMinus,
  lucideOctagonX,
  lucideX,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueMutation } from '../../../libs/mutations';
import { IssueQuery, StatusQuery } from '../../../libs/queries';
import { injectTeamPermissions } from '../../../libs/permissions/team-permission';
import { Issue, UpdateIssueDependenciesRequest } from '../../../libs/types';
import { colorTextMapping, statusIconMapping } from '../../../libs/utils';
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
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [
    provideIcons({ lucideOctagonX, lucideOctagonMinus, lucideX }),
  ],
})
export class IssueRelations {
  readonly issue = input.required<Issue>();

  private issueMutationService = inject(IssueMutation);
  private issueQueryService = inject(IssueQuery);
  private statusQueryService = inject(StatusQuery);

  private readonly permissions = injectTeamPermissions();
  protected readonly canEditDependencies = this.permissions.canEditDependencies;

  private routeParams = params<{ workspaceId: string; issueId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly issueId = computed(() => this.routeParams().issueId);

  protected readonly relationOptions = [
    { id: 'blockedBy', label: 'Blocked by' },
    { id: 'blocking', label: 'Blocking' },
  ];

  private statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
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
      this.workspaceId()!,
      this.issueId()!,
    ),
  }));

  readonly blockedByQuery = injectQuery(() => ({
    ...this.issueQueryService.getBlockedByIssues(
      this.workspaceId() ?? '',
      this.issueId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));
  readonly blockedByIssues = computed(() => this.blockedByQuery.data() ?? []);

  readonly blockingQuery = injectQuery(() => ({
    ...this.issueQueryService.getBlockingIssues(
      this.workspaceId() ?? '',
      this.issueId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));
  readonly blockingIssues = computed(() => this.blockingQuery.data() ?? []);

  readonly hasNoRelations = computed(
    () =>
      !this.blockedByQuery.isPending() &&
      !this.blockingQuery.isPending() &&
      this.blockedByIssues().length === 0 &&
      this.blockingIssues().length === 0,
  );

  // An issue can't block/be-blocked-by itself, and can't appear in both
  // relations at once (that would be a direct deadlock), so hide all of them.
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
    if (relationId === 'blocking') {
      this.addBlocking(issue);
    } else {
      this.addBlockedBy(issue);
    }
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
