import { AcceptedInvitation } from '@_shared/types';

/** Where someone who has just joined through an invitation should land. */
export function invitationDestination({
  workspaceId,
  teamId,
}: AcceptedInvitation): string[] {
  return teamId
    ? ['/workspaces', workspaceId, 'teams', teamId]
    : ['/workspaces', workspaceId];
}
