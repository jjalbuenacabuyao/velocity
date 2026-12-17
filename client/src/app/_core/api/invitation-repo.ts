import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  AcceptedInvitation,
  Invitation,
  InvitationPreview,
  SendInvitationRequest,
} from '@_shared/types';

@Service()
export class InvitationRepo {
  private http = inject(HttpClient);

  preview(token: string) {
    return lastValueFrom(
      this.http.get<InvitationPreview>(`/api/invitations/${token}`),
    );
  }

  accept(token: string) {
    return lastValueFrom(
      this.http.post<AcceptedInvitation>(
        `/api/invitations/${token}/accept`,
        null,
      ),
    );
  }

  /** The workspace's own invitations, or a team's when `teamId` is given. */
  list(workspaceId: string, teamId?: string) {
    return lastValueFrom(
      this.http.get<Invitation[]>(this.url(workspaceId, teamId)),
    );
  }

  send(
    workspaceId: string,
    teamId: string | undefined,
    req: SendInvitationRequest,
  ) {
    return lastValueFrom(
      this.http.post<Invitation>(this.url(workspaceId, teamId), req),
    );
  }

  resend(workspaceId: string, teamId: string | undefined, id: string) {
    return lastValueFrom(
      this.http.post<Invitation>(
        `${this.url(workspaceId, teamId)}/${id}/resend`,
        null,
      ),
    );
  }

  cancel(workspaceId: string, teamId: string | undefined, id: string) {
    return lastValueFrom(
      this.http.delete(`${this.url(workspaceId, teamId)}/${id}`),
    );
  }

  private url(workspaceId: string, teamId?: string) {
    const workspace = `/api/workspaces/${workspaceId}`;

    return teamId
      ? `${workspace}/teams/${teamId}/invitations`
      : `${workspace}/invitations`;
  }
}
