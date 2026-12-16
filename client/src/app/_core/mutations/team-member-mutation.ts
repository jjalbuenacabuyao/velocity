import { inject, Service } from '@angular/core';
import {
  MutationFunctionContext,
  mutationOptions,
} from '@tanstack/angular-query-experimental';
import { TeamRepo } from '@core/api/team-repo';
import { TeamQuery } from '@core/queries';
import { AddTeamMemberRequest, TeamMember, TeamRole } from '@_shared/types';

@Service()
export class TeamMemberMutation {
  private teamRepo = inject(TeamRepo);
  private teamQuery = inject(TeamQuery);

  readonly keys = {
    add: (teamId: string) => ['team-member', 'add', teamId],
    remove: (teamId: string) => ['team-member', 'remove', teamId],
    setRole: (teamId: string) => ['team-member', 'set-role', teamId],
  };

  add(workspaceId: string, teamId: string) {
    return mutationOptions({
      mutationKey: this.keys.add(teamId),
      mutationFn: (req: AddTeamMemberRequest) =>
        this.teamRepo.addTeamMember(workspaceId, teamId, req),
      onSuccess: (member, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.membersKey(teamId),
          (old: TeamMember[] = []) =>
            old.some((m) => m.id === member.id) ? old : [...old, member],
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidateMembers(teamId, context);
      },
    });
  }

  remove(workspaceId: string, teamId: string) {
    return mutationOptions({
      mutationKey: this.keys.remove(teamId),
      mutationFn: (vars: { userId: string }) =>
        this.teamRepo.removeTeamMember(workspaceId, teamId, vars.userId),
      onMutate: (vars, context) => {
        const prev = context.client.getQueryData(this.membersKey(teamId));

        context.client.setQueryData(
          this.membersKey(teamId),
          (old: TeamMember[] = []) =>
            old.filter((m) => m.id !== vars.userId),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        this.undo(teamId, context, onMutateResult?.prev);
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidateMembers(teamId, context);
      },
    });
  }

  setRole(workspaceId: string, teamId: string) {
    return mutationOptions({
      mutationKey: this.keys.setRole(teamId),
      mutationFn: (vars: { userId: string; role: TeamRole }) =>
        this.teamRepo.setTeamMemberRole(workspaceId, teamId, vars.userId, {
          role: vars.role,
        }),
      onMutate: (vars, context) => {
        const prev = context.client.getQueryData(this.membersKey(teamId));

        context.client.setQueryData(
          this.membersKey(teamId),
          (old: TeamMember[] = []) =>
            old.map((m) =>
              m.id === vars.userId
                ? { ...m, role: vars.role, isLeader: vars.role === 'lead' }
                : m,
            ),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        this.undo(teamId, context, onMutateResult?.prev);
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidateMembers(teamId, context);
      },
    });
  }

  private undo(
    teamId: string,
    context: MutationFunctionContext,
    prevValue: unknown,
  ) {
    context.client.setQueryData(this.membersKey(teamId), prevValue);
  }

  private invalidateMembers(teamId: string, context: MutationFunctionContext) {
    context.client.invalidateQueries({ queryKey: this.membersKey(teamId) });
  }

  private membersKey(teamId: string) {
    return this.teamQuery.keys.teamMembers(teamId);
  }
}
