import { Base } from './base';
import { TeamRole } from './team-member';
import { WorkspaceRole } from './workspace-member';

/** A workspace role, or a team role when the invitation has a team. */
export type InvitationRole = WorkspaceRole | TeamRole;

export type Invitation = Pick<Base, 'id' | 'createdAt' | 'updatedAt'> & {
  workspaceId: string;
  teamId: string | null;
  email: string;
  role: InvitationRole;
  invitedById: string;
  expiresAt: string;
};

export type SendInvitationRequest = {
  email: string;
  role: InvitationRole;
};

export type InvitationStatus = 'pending' | 'expired' | 'void';

/** What the page behind an invitation's link shows to whoever holds it. */
export type InvitationPreview = {
  status: InvitationStatus;
  workspaceId: string;
  workspaceName: string;
  teamId: string | null;
  teamName: string | null;
  inviterName: string;
  role: InvitationRole;
  email: string;
  hasAccount: boolean;
  signedIn: boolean;
};

/** Where someone who accepted an invitation should go. */
export type AcceptedInvitation = {
  workspaceId: string;
  teamId: string | null;
};
