export type Team = {
  id: number;
  name: string;
  workspaceId: number;
  teamCode: string;
}

export type CreateTeamRequest = Omit<Team, 'id'>;