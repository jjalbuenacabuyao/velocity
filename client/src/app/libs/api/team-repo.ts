import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateTeamRequest, Team } from '../types';

@Service()
export class TeamRepo {
  private http = inject(HttpClient);

  getWorkspaceTeams(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Team[]>(`/api/workspaces/${workspaceId}/teams`),
    );
  }

  createTeam(workspaceId: string, req: CreateTeamRequest) {
    return lastValueFrom(
      this.http.post<Team>(`/api/workspaces/${workspaceId}/teams`, req),
    );
  }
}
