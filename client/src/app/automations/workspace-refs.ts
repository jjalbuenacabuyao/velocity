import { computed } from '@angular/core';
import { inject } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import {
  PriorityLevelQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
  TagQuery,
  TeamQuery,
  UserQuery,
} from '@core/queries';
import { compareOrder } from '@_shared/utils';
import { WorkspaceRefs } from './automation-catalog';
import { FlowDraft } from './automation-designer/flow-draft';

/**
 * What the workspace has that steps name — its statuses, priorities, tags,
 * members, teams, sprint statuses and the team's sprints — with the names to
 * show for their IDs.
 */
export function injectWorkspaceRefs() {
  // Inside a designer or a run view, the sprints are those of its team.
  const draft = inject(FlowDraft, { optional: true });
  const teamId = () => draft?.teamId() ?? null;
  const statusQuery = inject(StatusQuery);
  const priorityQuery = inject(PriorityLevelQuery);
  const tagQuery = inject(TagQuery);
  const userQuery = inject(UserQuery);
  const teamQuery = inject(TeamQuery);
  const sprintStatusQuery = inject(SprintStatusQuery);
  const sprintQuery = inject(SprintQuery);

  const routeParams = params<{ workspaceId: string }>();
  const workspaceId = computed(() => routeParams().workspaceId ?? '');
  const enabled = () => workspaceId() !== '';

  const statuses = injectQuery(() => ({
    ...statusQuery.getWorkspaceStatuses(workspaceId()),
    enabled: enabled(),
  }));
  const priorities = injectQuery(() => ({
    ...priorityQuery.getWorkspacePriorityLevels(workspaceId()),
    enabled: enabled(),
  }));
  const tags = injectQuery(() => ({
    ...tagQuery.getWorkspaceTags(workspaceId()),
    enabled: enabled(),
  }));
  const members = injectQuery(() => ({
    ...userQuery.getWorkspaceMembers(workspaceId()),
    enabled: enabled(),
  }));
  const teams = injectQuery(() => ({
    ...teamQuery.getWorkspaceTeams(workspaceId()),
    enabled: enabled(),
  }));
  const sprintStatuses = injectQuery(() => ({
    ...sprintStatusQuery.getWorkspaceSprintStatuses(workspaceId()),
    enabled: enabled(),
  }));
  const sprints = injectQuery(() => ({
    ...sprintQuery.getTeamSprints(workspaceId(), teamId() ?? ''),
    enabled: enabled() && !!teamId(),
  }));

  const orderedStatuses = computed(() =>
    [...(statuses.data() ?? [])].sort(
      (a, b) => a.statusType - b.statusType || compareOrder(a.order, b.order),
    ),
  );
  const orderedPriorities = computed(() =>
    [...(priorities.data() ?? [])].sort((a, b) =>
      compareOrder(a.order, b.order),
    ),
  );

  const orderedSprintStatuses = computed(() =>
    [...(sprintStatuses.data() ?? [])].sort(
      (a, b) =>
        a.sprintStatusType - b.sprintStatusType ||
        compareOrder(a.order, b.order),
    ),
  );

  const refs = computed<WorkspaceRefs>(() => ({
    statuses: orderedStatuses(),
    priorityLevels: orderedPriorities(),
    sprintStatuses: orderedSprintStatuses(),
  }));
  const ready = computed(
    () =>
      statuses.data() !== undefined &&
      priorities.data() !== undefined &&
      sprintStatuses.data() !== undefined,
  );

  const nameOf = (
    list: { id: string; name: string }[] | undefined,
    id: string | null | undefined,
  ) => (id ? (list?.find((item) => item.id === id)?.name ?? 'Deleted') : null);

  return {
    workspaceId,
    refs,
    ready,
    tags: computed(() => tags.data() ?? []),
    teams: computed(() => teams.data() ?? []),
    sprintStatuses: orderedSprintStatuses,
    sprints: computed(() => sprints.data() ?? []),
    statusName: (id: string | null | undefined) => nameOf(statuses.data(), id),
    priorityName: (id: string | null | undefined) =>
      nameOf(priorities.data(), id),
    tagName: (id: string | null | undefined) => nameOf(tags.data(), id),
    teamName: (id: string | null | undefined) => nameOf(teams.data(), id),
    sprintStatusName: (id: string | null | undefined) =>
      nameOf(sprintStatuses.data(), id),
    sprintName: (id: string | null | undefined) =>
      id
        ? (sprints.data()?.find((sprint) => sprint.id === id)?.title ??
          'A sprint you can’t see')
        : null,
    memberName: (id: string | null | undefined) => {
      if (!id) return null;
      const member = members.data()?.find((m) => m.id === id);

      return member ? `${member.firstName} ${member.lastName}` : 'Someone';
    },
  };
}

export type WorkspaceRefLookups = ReturnType<typeof injectWorkspaceRefs>;
