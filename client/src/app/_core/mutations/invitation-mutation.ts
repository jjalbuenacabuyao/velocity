import { inject, Service } from '@angular/core';
import {
  MutationFunctionContext,
  mutationOptions,
} from '@tanstack/angular-query-experimental';
import { InvitationRepo } from '@core/api/invitation-repo';
import { CurrentUserQuery, InvitationQuery } from '@core/queries';
import { Invitation, SendInvitationRequest } from '@_shared/types';

@Service()
export class InvitationMutation {
  private invitationRepo = inject(InvitationRepo);
  private invitationQuery = inject(InvitationQuery);
  private currentUserQuery = inject(CurrentUserQuery);

  readonly keys = {
    send: (workspaceId: string, teamId?: string) => [
      'invitation',
      'send',
      workspaceId,
      teamId,
    ],
    resend: (workspaceId: string, teamId?: string) => [
      'invitation',
      'resend',
      workspaceId,
      teamId,
    ],
    cancel: (workspaceId: string, teamId?: string) => [
      'invitation',
      'cancel',
      workspaceId,
      teamId,
    ],
    accept: ['invitation', 'accept'],
  };

  send(workspaceId: string, teamId?: string) {
    return mutationOptions({
      mutationKey: this.keys.send(workspaceId, teamId),
      mutationFn: (req: SendInvitationRequest) =>
        this.invitationRepo.send(workspaceId, teamId, req),
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidate(workspaceId, teamId, context);
      },
    });
  }

  resend(workspaceId: string, teamId?: string) {
    return mutationOptions({
      mutationKey: this.keys.resend(workspaceId, teamId),
      mutationFn: (vars: { id: string }) =>
        this.invitationRepo.resend(workspaceId, teamId, vars.id),
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidate(workspaceId, teamId, context);
      },
    });
  }

  cancel(workspaceId: string, teamId?: string) {
    return mutationOptions({
      mutationKey: this.keys.cancel(workspaceId, teamId),
      mutationFn: (vars: { id: string }) =>
        this.invitationRepo.cancel(workspaceId, teamId, vars.id),
      onMutate: (vars, context) => {
        const key = this.invitationQuery.keys.list(workspaceId, teamId);
        const prev = context.client.getQueryData(key);

        context.client.setQueryData(key, (old: Invitation[] = []) =>
          old.filter((invitation) => invitation.id !== vars.id),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.invitationQuery.keys.list(workspaceId, teamId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        this.invalidate(workspaceId, teamId, context);
      },
    });
  }

  accept() {
    return mutationOptions({
      mutationKey: this.keys.accept,
      mutationFn: (token: string) => this.invitationRepo.accept(token),
      // They are in a workspace they weren't in, and maybe a team.
      onSuccess: (data, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.currentUserQuery.keys.me,
        });
      },
    });
  }

  private invalidate(
    workspaceId: string,
    teamId: string | undefined,
    context: MutationFunctionContext,
  ) {
    context.client.invalidateQueries({
      queryKey: this.invitationQuery.keys.list(workspaceId, teamId),
    });
  }
}
