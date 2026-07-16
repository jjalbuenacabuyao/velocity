import { Base } from './base';

export type Team = Base & {
  name: string;
  teamCode: string;
  description: string;
  workspaceId: string;
};

export type CreateTeamRequest = Pick<Team, 'name' | 'teamCode' | 'description'>;
export type UpdateTeamRequest = Partial<Pick<Team, 'name' | 'description'>>;
