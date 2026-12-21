import { computed, inject, Signal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import {
  CurrentUserQuery,
  injectTeamSprints,
  ProjectQuery,
} from '@core/queries';
import { tellApartByTeam } from '@_shared/utils';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import {
  IssueGroupingOptionValue,
  IssueViewSettings,
} from './team-issues-view-settings/issue-view-settings';
import {
  hasFailedWithoutData,
  LookupQuery,
  refetchFailed,
} from './refetch-failed';

/**
 * The teams, projects and sprints an issue view groups by: its team's on a team
 * page, and those of every team the user is in on My Issues.
 */
export function injectGroupingLookups(
  workspaceId: Signal<string | undefined>,
  feedScope: Signal<IssueListScope | undefined>,
  settings: Signal<IssueViewSettings>,
) {
  const currentUserQuery = inject(CurrentUserQuery);
  const projectQuery = inject(ProjectQuery);

  const teamId = computed(() => {
    const scope = feedScope();
    return scope?.kind === 'team' ? scope.teamId : undefined;
  });
  const spansTeams = computed(() => feedScope()?.kind === 'me');
  const groupsBy = (field: IssueGroupingOptionValue) =>
    settings().grouping === field || settings().subGrouping === field;

  const teamsQuery = injectQuery(() => ({
    ...currentUserQuery.getMyTeams(workspaceId() ?? ''),
    enabled: workspaceId() !== undefined,
  }));
  const teams = computed(() => teamsQuery.data() ?? []);

  const projectsQuery = injectQuery(() =>
    spansTeams()
      ? {
          ...projectQuery.getWorkspaceProjects(workspaceId() ?? ''),
          enabled: workspaceId() !== undefined && groupsBy('project'),
        }
      : {
          ...projectQuery.getTeamProjects(workspaceId() ?? '', teamId() ?? ''),
          enabled: workspaceId() !== undefined && teamId() !== undefined,
        },
  );
  const projects = computed(() => {
    const found = projectsQuery.data() ?? [];
    if (!spansTeams()) return found;

    // The workspace's projects include those of teams the user isn't in.
    const mine = new Set(teams().map((team) => team.id));

    return tellApartByTeam(
      found.filter((project) => mine.has(project.teamId)),
      'name',
      teams(),
    );
  });

  // Each team's sprints are a request of their own, so across teams they are
  // only asked for when something groups by them.
  const sprintTeamIds = computed(() => {
    const own = teamId();
    if (own !== undefined) return [own];

    return spansTeams() && groupsBy('sprint')
      ? teams().map((team) => team.id)
      : [];
  });
  const { queries: sprintQueries, sprints: found } = injectTeamSprints(
    workspaceId,
    sprintTeamIds,
  );
  // Undefined until every team's have arrived: only then is a sprint that isn't
  // listed one the user can't see.
  const sprints = computed(() => {
    const all = found();

    return all && tellApartByTeam(all, 'title', teams());
  });

  // What My Issues can't group without. A team's page shows what it has.
  const required = computed<(LookupQuery & { isPending(): boolean })[]>(() => {
    if (!spansTeams()) return [];

    const byProject = groupsBy('project');

    return [
      ...(byProject || groupsBy('sprint') || groupsBy('team')
        ? [teamsQuery]
        : []),
      ...(byProject ? [projectsQuery] : []),
      ...sprintQueries(),
    ];
  });

  return {
    teams,
    projects,
    sprints,
    isPending: computed(() => required().some((query) => query.isPending())),
    hasError: computed(() => hasFailedWithoutData(required())),
    retry: () => refetchFailed(required()),
  };
}
