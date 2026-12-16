import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  MyTeamRole,
  Team,
  UpdateCurrentUserRequest,
  User,
  Workspace,
} from '@_shared/types';

@Service()
export class CurrentUserRepo {
  private readonly http = inject(HttpClient);

  getMe() {
    return lastValueFrom(this.http.get<User>('/api/me'));
  }

  updateMe(req: UpdateCurrentUserRequest) {
    return lastValueFrom(this.http.patch<User>('/api/me', req));
  }

  deleteMe() {
    return lastValueFrom(this.http.delete<void>('/api/me'));
  }

  getMyWorkspaces() {
    return lastValueFrom(this.http.get<Workspace[]>('/api/me/workspaces'));
  }

  getMyTeams(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Team[]>(`/api/me/teams?workspaceId=${workspaceId}`),
    );
  }

  getMyTeamRoles(workspaceId: string) {
    return lastValueFrom(
      this.http.get<MyTeamRole[]>(
        `/api/me/team-roles?workspaceId=${workspaceId}`,
      ),
    );
  }
}
