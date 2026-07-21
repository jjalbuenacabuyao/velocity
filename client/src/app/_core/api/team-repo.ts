import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  AddTeamMemberRequest,
  CreateTeamRequest,
  SetTeamMemberRoleRequest,
  Team,
  TeamMember,
  UpdateTeamRequest,
} from '@_shared/types';

@Service()
export class TeamRepo {
  private http = inject(HttpClient);

  getTeamById(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<Team>(`/api/workspaces/${workspaceId}/teams/${teamId}`),
    );
  }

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

  updateTeam(workspaceId: string, teamId: string, req: UpdateTeamRequest) {
    return lastValueFrom(
      this.http.patch<Team>(
        `/api/workspaces/${workspaceId}/teams/${teamId}`,
        req,
      ),
    );
  }

  deleteTeam(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/teams/${teamId}`),
    );
  }

  getTeamMembers(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<TeamMember[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/members`,
      ),
    );
  }

  addTeamMember(
    workspaceId: string,
    teamId: string,
    req: AddTeamMemberRequest,
  ) {
    return lastValueFrom(
      this.http.post<TeamMember>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/members`,
        req,
      ),
    );
  }

  removeTeamMember(workspaceId: string, teamId: string, userId: string) {
    return lastValueFrom(
      this.http.delete(
        `/api/workspaces/${workspaceId}/teams/${teamId}/members/${userId}`,
      ),
    );
  }

  setTeamMemberRole(
    workspaceId: string,
    teamId: string,
    userId: string,
    req: SetTeamMemberRoleRequest,
  ) {
    return lastValueFrom(
      this.http.patch<TeamMember>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/members/${userId}/role`,
        req,
      ),
    );
  }
}
