import { AcceptedInvitation } from '@_shared/types';

export function invitationDestination({
  workspaceId,
  teamId,
}: AcceptedInvitation): string[] {
  return teamId
    ? ['/workspaces', workspaceId, 'teams', teamId]
    : ['/workspaces', workspaceId];
}
