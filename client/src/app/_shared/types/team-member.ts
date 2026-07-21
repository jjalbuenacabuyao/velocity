import { User } from './user';

export type TeamRole = 'lead' | 'member' | 'reporter';

export type TeamMember = User & {
  role: TeamRole;
  isLeader: boolean;
};

export type AddTeamMemberRequest = {
  userId: string;
  role: TeamRole;
};

export type SetTeamMemberRoleRequest = {
  role: TeamRole;
};

// The current user's role in a single team, as returned by GET /me/team-roles.
export type MyTeamRole = {
  teamId: string;
  role: TeamRole;
};
