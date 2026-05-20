import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { CreateTeamRequest, Team } from '@core/types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class TeamRepo {
  private readonly http = inject(HttpClient);

  getTeamsByWorkspaceId(workspaceId: number) {
    return lastValueFrom(
      this.http.get<Team[]>(apiUrl('/api/teams'), {
        params: {
          workspaceId,
        },
      }),
    )
  }

  createTeam(request: CreateTeamRequest) {
    return lastValueFrom(
      this.http.post<Team>(apiUrl('/api/teams'), request)
    )
  }
}
