import { computed, inject, Signal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { CurrentUserQuery, TeamQuery, UserQuery } from '@core/queries';
import { Team } from '@_shared/types';

export type ManagedTeams = {
  /** Undefined until it is known. */
  teams: Signal<Team[] | undefined>;
  canManage: (teamId: string) => boolean;
};

/**
 * The teams whose projects and sprints the user may create and change: every
 * team for a workspace admin, otherwise the ones they lead.
 */
export function injectManagedTeams(
  enabled: () => boolean = () => true,
): ManagedTeams {
  const currentUserQuery = inject(CurrentUserQuery);
  const teamQuery = inject(TeamQuery);
  const userQuery = inject(UserQuery);

  const routeParams = params<{ workspaceId: string }>();
  const workspaceId = computed(() => routeParams().workspaceId);
  const ready = () => enabled() && workspaceId() !== undefined;

  const meQuery = injectQuery(() => ({
    ...currentUserQuery.getMe(),
    enabled: ready(),
  }));
  const membersQuery = injectQuery(() => ({
    ...userQuery.getWorkspaceMembers(workspaceId() ?? ''),
    enabled: ready(),
  }));
  const rolesQuery = injectQuery(() => ({
    ...currentUserQuery.getMyTeamRoles(workspaceId() ?? ''),
    enabled: ready(),
  }));
  const teamsQuery = injectQuery(() => ({
    ...teamQuery.getWorkspaceTeams(workspaceId() ?? ''),
    enabled: ready(),
  }));

  const isAdmin = computed(() => {
    const id = meQuery.data()?.id;

    return (
      membersQuery.data()?.find((member) => member.id === id)?.role === 'admin'
    );
  });
  const ledTeamIds = computed(
    () =>
      new Set(
        rolesQuery
          .data()
          ?.filter(({ role }) => role === 'lead')
          .map(({ teamId }) => teamId),
      ),
  );

  const canManage = (teamId: string) => isAdmin() || ledTeamIds().has(teamId);

  const teams = computed(() => {
    // Nothing until every answer is in, so a picker never settles on part of the list.
    if (!meQuery.data() || !membersQuery.data() || !rolesQuery.data()) {
      return undefined;
    }

    return teamsQuery.data()?.filter((team) => canManage(team.id));
  });

  return { teams, canManage };
}
