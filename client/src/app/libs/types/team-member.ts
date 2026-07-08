import { User } from './user';

export type TeamMember = User & {
  isLeader: boolean;
};

export type AddTeamMemberRequest = {
  userId: string;
};

export type SetTeamLeaderRequest = {
  userId: string;
};
