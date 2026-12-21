import { computed, inject, Signal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import {
  lucideCircleUser,
  lucideFolder,
  lucideIterationCw,
} from '@ng-icons/lucide';
import {
  CurrentUserQuery,
  injectTeamSprints,
  PriorityLevelQuery,
  ProjectQuery,
  StatusQuery,
  TagQuery,
  UserQuery,
} from '@core/queries';
import { IssueFilterField, NO_VALUE_FILTER_ID } from '@_shared/types';
import {
  colorMapping,
  DATE_BUCKETS,
  priorityLevelIconMapping,
  quarterOptionsWindow,
  statusIconMapping,
  tellApartByTeam,
} from '@_shared/utils';

export type IssueFilterOption = {
  id: string;
  label: string;
  icon?: string;
  colorClass?: string;
};

export type IssueFilterOptions = {
  options: Signal<IssueFilterOption[]>;
  isPending: Signal<boolean>;
};

export function injectIssueFilterOptions(
  field: Signal<IssueFilterField>,
): IssueFilterOptions {
  const statusQueryService = inject(StatusQuery);
  const priorityLevelQueryService = inject(PriorityLevelQuery);
  const userQueryService = inject(UserQuery);
  const tagQueryService = inject(TagQuery);
  const projectQueryService = inject(ProjectQuery);
  const currentUserQueryService = inject(CurrentUserQuery);

  const routeParams = params<{ workspaceId: string; teamId: string }>();
  const workspaceId = computed(() => routeParams().workspaceId);
  const teamId = computed(() => routeParams().teamId);
  const enabledFor = (target: IssueFilterField) =>
    workspaceId() !== undefined && field() === target;

  const statusQuery = injectQuery(() => ({
    ...statusQueryService.getWorkspaceStatuses(workspaceId() ?? ''),
    enabled: enabledFor('status'),
  }));
  const priorityLevelQuery = injectQuery(() => ({
    ...priorityLevelQueryService.getWorkspacePriorityLevels(
      workspaceId() ?? '',
    ),
    enabled: enabledFor('priority'),
  }));
  const membersQuery = injectQuery(() => ({
    ...userQueryService.getWorkspaceMembers(workspaceId() ?? ''),
    enabled: enabledFor('assignee'),
  }));
  const tagQuery = injectQuery(() => ({
    ...tagQueryService.getWorkspaceTags(workspaceId() ?? ''),
    enabled: enabledFor('tag'),
  }));
  const projectQuery = injectQuery(() => ({
    ...projectQueryService.getWorkspaceProjects(workspaceId() ?? ''),
    enabled: enabledFor('project'),
  }));
  // My Issues isn't one team's page, so it offers the sprints of all of them.
  const teamsQuery = injectQuery(() => ({
    ...currentUserQueryService.getMyTeams(workspaceId() ?? ''),
    enabled: enabledFor('sprint') && !teamId(),
  }));
  const sprintTeamIds = computed(() => {
    if (field() !== 'sprint') return [];

    const own = teamId();
    return own ? [own] : (teamsQuery.data() ?? []).map((team) => team.id);
  });
  const teamSprints = injectTeamSprints(workspaceId, sprintTeamIds);

  const options = computed<IssueFilterOption[]>(() => {
    switch (field()) {
      case 'status':
        return [...(statusQuery.data() ?? [])]
          .sort((a, b) => a.statusType - b.statusType)
          .map((status) => ({
            id: status.id,
            label: status.name,
            icon: statusIconMapping[status.statusType],
          }));
      case 'priority':
        return [
          ...(priorityLevelQuery.data() ?? []).map((priorityLevel) => ({
            id: priorityLevel.id,
            label: priorityLevel.name,
            icon: priorityLevelIconMapping[priorityLevel.icon],
          })),
          { id: NO_VALUE_FILTER_ID, label: 'No priority' },
        ];
      case 'assignee':
        return [
          ...(membersQuery.data() ?? []).map((member) => ({
            id: member.id,
            label:
              `${member.firstName} ${member.lastName}`.trim() || member.email,
          })),
          {
            id: NO_VALUE_FILTER_ID,
            label: 'No assignee',
            icon: lucideCircleUser,
          },
        ];
      case 'tag':
        return (tagQuery.data() ?? []).map((tag) => ({
          id: tag.id,
          label: tag.name,
          colorClass: colorMapping[tag.color] ?? colorMapping['gray'],
        }));
      case 'project':
        return [
          ...(projectQuery.data() ?? []).map((project) => ({
            id: project.id,
            label: project.name,
            icon: lucideFolder,
          })),
          { id: NO_VALUE_FILTER_ID, label: 'No project' },
        ];
      case 'sprint':
        return [
          ...tellApartByTeam(
            [...(teamSprints.sprints() ?? [])],
            'title',
            teamsQuery.data() ?? [],
          )
            .sort((a, b) => {
              const aStart = a.startDate ?? a.createdAt;
              const bStart = b.startDate ?? b.createdAt;
              return aStart.localeCompare(bStart);
            })
            .map((sprint) => ({
              id: sprint.id,
              label: sprint.title,
              icon: lucideIterationCw,
            })),
          { id: NO_VALUE_FILTER_ID, label: 'No sprint' },
        ];
      case 'startDate':
      case 'dueDate':
        return DATE_BUCKETS.map((bucket) => ({
          id: bucket.id,
          label: bucket.label,
        }));
      case 'quarter':
        return quarterOptionsWindow();
    }
  });

  const isPending = computed(() => {
    switch (field()) {
      case 'status':
        return statusQuery.isPending();
      case 'priority':
        return priorityLevelQuery.isPending();
      case 'assignee':
        return membersQuery.isPending();
      case 'tag':
        return tagQuery.isPending();
      case 'project':
        return projectQuery.isPending();
      case 'sprint':
        return (
          (!teamId() && teamsQuery.isPending()) ||
          teamSprints.queries().some((query) => query.isPending())
        );
      case 'startDate':
      case 'dueDate':
      case 'quarter':
        return false;
    }
  });

  return { options, isPending };
}
