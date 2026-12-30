import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { DateTime } from 'luxon';
import {
  IssueQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
} from '@core/queries';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import {
  Issue,
  SprintStatusType,
  SprintWithProgress,
  StatusType,
} from '@_shared/types';

type SprintBreakdown = { label: string; count: number; colorClass: string };
import { shortDateRange } from '@_shared/utils/short-date';

const STATUS_TYPE_LABELS: Record<StatusType, string> = {
  [StatusType.Backlog]: 'Backlog',
  [StatusType.InProgress]: 'In progress',
  [StatusType.Done]: 'Done',
  [StatusType.Cancelled]: 'Cancelled',
  [StatusType.Duplicate]: 'Duplicate',
};

const STATUS_TYPE_COLORS: Record<StatusType, string> = {
  [StatusType.Backlog]: 'bg-muted-foreground',
  [StatusType.InProgress]: 'bg-yellow-500',
  [StatusType.Done]: 'bg-green-500',
  [StatusType.Cancelled]: 'bg-red-500',
  [StatusType.Duplicate]: 'bg-blue-500',
};

const STATUS_TYPE_ORDER: StatusType[] = [
  StatusType.Backlog,
  StatusType.InProgress,
  StatusType.Done,
  StatusType.Cancelled,
  StatusType.Duplicate,
];

@Component({
  selector: 'vel-active-sprints',
  imports: [HlmProgressImports, RouterLink],
  templateUrl: './active-sprints.html',
})
export class ActiveSprints {
  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  protected readonly seesOwnIssuesOnly =
    injectTeamPermissions().seesOwnIssuesOnly;
  protected readonly dateRange = shortDateRange;

  private readonly realtimeSprints = injectSprintRealtime();
  private readonly realtimeIssues = injectIssueRealtime();

  private readonly sprintQueryService = inject(SprintQuery);
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly statusQueryService = inject(StatusQuery);

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprintsWithProgress(
      this.workspaceId(),
      this.teamId(),
    ),
    enabled: !!this.workspaceId() && !!this.teamId(),
  }));

  private readonly sprintStatusesQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId(),
    ),
    enabled: !!this.workspaceId(),
  }));

  private readonly issuesQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(this.workspaceId(), this.teamId()),
    enabled: !!this.workspaceId() && !!this.teamId(),
  }));

  private readonly statusesQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
    enabled: !!this.workspaceId(),
  }));

  private readonly statusTypeById = computed(() => {
    const statuses = this.statusesQuery.data() ?? [];
    return new Map(statuses.map((s) => [s.id, s.statusType]));
  });

  protected readonly activeSprint = computed<SprintWithProgress | undefined>(
    () => {
      const sprints = this.sprintsQuery.data();
      const sprintStatuses = this.sprintStatusesQuery.data();
      if (!sprints || !sprintStatuses) return undefined;

      const activeStatusIds = new Set(
        sprintStatuses
          .filter((s) => s.sprintStatusType === SprintStatusType.Active)
          .map((s) => s.id),
      );

      return sprints.find(
        (sprint) =>
          sprint.sprintStatusId !== null &&
          activeStatusIds.has(sprint.sprintStatusId),
      );
    },
  );

  private readonly activeSprintIssues = computed<Issue[]>(() => {
    const sprint = this.activeSprint();
    if (!sprint) return [];

    return (this.issuesQuery.data() ?? []).filter(
      (issue) => issue.sprintId === sprint.id,
    );
  });

  protected readonly sprintBreakdown = computed<SprintBreakdown[]>(() => {
    const statusTypes = this.statusTypeById();
    const counts = new Map<StatusType, number>();

    for (const issue of this.activeSprintIssues()) {
      const statusType = statusTypes.get(issue.statusId);
      if (statusType === undefined) continue;

      counts.set(statusType, (counts.get(statusType) ?? 0) + 1);
    }

    return STATUS_TYPE_ORDER.filter((type) => (counts.get(type) ?? 0) > 0).map(
      (type) => ({
        label: STATUS_TYPE_LABELS[type],
        count: counts.get(type) ?? 0,
        colorClass: STATUS_TYPE_COLORS[type],
      }),
    );
  });

  // Below zero once it is overdue.
  private readonly daysLeft = computed(() => {
    const endDate = this.activeSprint()?.endDate;
    if (!endDate) return null;

    const today = DateTime.now().startOf('day');
    return Math.round(DateTime.fromISO(endDate).diff(today, 'days').days);
  });
  protected readonly isOverdue = computed(() => (this.daysLeft() ?? 0) < 0);
  protected readonly timeLeft = computed(() => {
    const daysLeft = this.daysLeft();
    if (daysLeft === null) return null;
    if (daysLeft === 0) return 'Ends today';

    const days = Math.abs(daysLeft);
    return `${days} ${days === 1 ? 'day' : 'days'} ${daysLeft < 0 ? 'overdue' : 'left'}`;
  });
}
