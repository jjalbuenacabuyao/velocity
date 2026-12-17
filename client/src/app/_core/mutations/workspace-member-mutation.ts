import { inject, Service } from '@angular/core';
import {
  MutationFunctionContext,
  mutationOptions,
} from '@tanstack/angular-query-experimental';
import { UserRepo } from '@core/api/user-repo';
import { UserQuery } from '@core/queries';
import {
  WorkspaceMember,
  WorkspaceRole,
} from '@_shared/types';

@Service()
export class WorkspaceMemberMutation {
  private userRepo = inject(UserRepo);
  private userQuery = inject(UserQuery);

  readonly keys = {
    updateRole: (workspaceId: string) => [
      'workspace-member',
      'update-role',
      workspaceId,
    ],
    remove: (workspaceId: string) => [
      'workspace-member',
      'remove',
      workspaceId,
    ],
  };

  updateRole(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.updateRole(workspaceId),
      mutationFn: (vars: { userId: string; role: WorkspaceRole }) =>
        this.userRepo.updateWorkspaceMemberRole(workspaceId, vars.userId, {
          role: vars.role,
        }),
      onMutate: (vars, context) => {
        const prev = context.client.getQueryData(this.membersKey(workspaceId));

        context.client.setQueryData(
          this.membersKey(workspaceId),
          (old: WorkspaceMember[] = []) =>
            old.map((m) =>
              m.id === vars.userId ? { ...m, role: vars.role } : m,
            ),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        this.undo(workspaceId, context, onMutateResult?.prev);
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidateMembers(workspaceId, context);
      },
    });
  }

  remove(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.remove(workspaceId),
      mutationFn: (vars: { userId: string }) =>
        this.userRepo.removeWorkspaceMember(workspaceId, vars.userId),
      onMutate: (vars, context) => {
        const prev = context.client.getQueryData(this.membersKey(workspaceId));

        context.client.setQueryData(
          this.membersKey(workspaceId),
          (old: WorkspaceMember[] = []) =>
            old.filter((m) => m.id !== vars.userId),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        this.undo(workspaceId, context, onMutateResult?.prev);
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidateMembers(workspaceId, context);
      },
    });
  }

  private undo(
    workspaceId: string,
    context: MutationFunctionContext,
    prevValue: unknown,
  ) {
    context.client.setQueryData(this.membersKey(workspaceId), prevValue);
  }

  private invalidateMembers(
    workspaceId: string,
    context: MutationFunctionContext,
  ) {
    context.client.invalidateQueries({
      queryKey: this.membersKey(workspaceId),
    });
  }

  private membersKey(workspaceId: string) {
    return this.userQuery.keys.workspaceMembers(workspaceId);
  }
}
