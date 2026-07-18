import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import {
  IssueQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
} from '../../../libs/queries';
import { injectIssueRealtime, injectSprintRealtime } from '../../../libs/realtime';
import {
  Issue,
  SprintStatusType,
  SprintWithProgress,
  StatusType,
} from '../../../libs/types';

type SprintBreakdown = { label: string; count: number; colorClass: string };

// Sentence case, deliberately — the design uppercases these but the app does not.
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
  [StatusType.Done]: 'bg-violet-500',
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
  imports: [DatePipe, HlmProgressImports],
  templateUrl: './active-sprints.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActiveSprints {
  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  // Reads the sprint and issue caches, so it owns both realtime subscriptions.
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

  // statusId -> StatusType, so issues can be bucketed by type.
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

  protected readonly daysLeft = computed(() => {
    const endDate = this.activeSprint()?.endDate;
    if (!endDate) return null;

    const end = new Date(endDate);
    const today = new Date();
    const days = Math.ceil(
      (end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    );

    return days < 0 ? 0 : days;
  });
}
