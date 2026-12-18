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

export type MyTeamRole = {
  teamId: string;
  role: TeamRole;
};
