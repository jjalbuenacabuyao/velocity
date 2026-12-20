import { Base } from './base';
import { TeamRole } from './team-member';
import { WorkspaceRole } from './workspace-member';

export type InvitationRole = WorkspaceRole | TeamRole;

export type Invitation = Pick<Base, 'id' | 'createdAt' | 'updatedAt'> & {
  workspaceId: string;
  teamId: string | null;
  email: string;
  role: InvitationRole;
  invitedById: string;
  expiresAt: string;
};

export type SendInvitationsRequest = {
  emails: string[];
  role: InvitationRole;
};

export type SentInvitations = {
  sent: Invitation[];
  skipped: { email: string; reason: string }[];
};

export type InvitationStatus = 'pending' | 'expired' | 'void';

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

export type AcceptedInvitation = {
  workspaceId: string;
  teamId: string | null;
};
