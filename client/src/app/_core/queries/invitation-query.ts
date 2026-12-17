import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { InvitationRepo } from '@core/api/invitation-repo';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

@Service()
export class InvitationQuery {
  private invitationRepo = inject(InvitationRepo);

  readonly keys = {
    preview: (token: string) => ['invitations', 'preview', token],
    list: (workspaceId: string, teamId?: string) =>
      teamId
        ? ['workspaces', workspaceId, 'teams', teamId, 'invitations']
        : ['workspaces', workspaceId, 'invitations'],
  };

  preview(token: string) {
    return queryOptions({
      queryKey: this.keys.preview(token),
      queryFn: () => this.invitationRepo.preview(token),
      retry: retryExceptClientErrors,
    });
  }

  list(workspaceId: string, teamId?: string) {
    return queryOptions({
      queryKey: this.keys.list(workspaceId, teamId),
      queryFn: () => this.invitationRepo.list(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }
}
