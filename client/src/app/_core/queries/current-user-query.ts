import { inject, Injectable } from '@angular/core';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { queryOptions } from '@tanstack/angular-query';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

@Injectable({
  providedIn: 'root',
})
export class CurrentUserQuery {
  private currentUserRepo = inject(CurrentUserRepo);

  readonly keys = {
    me: ['me'],
    myFeatures: ['me', 'features'],
    myWorkspaces: ['me', 'workspaces'],
    myTeams: (workspaceId: string) => ['me', 'teams', workspaceId],
    myTeamRoles: (workspaceId: string) => ['me', 'team-roles', workspaceId],
    emailChange: (token: string) => ['email-change', token],
  };

  getMe() {
    return queryOptions({
      queryKey: this.keys.me,
      queryFn: () => this.currentUserRepo.getMe(),
      staleTime: STALE_TIME,
    });
  }

  getEmailChange(token: string) {
    return queryOptions({
      queryKey: this.keys.emailChange(token),
      queryFn: () => this.currentUserRepo.getEmailChange(token),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
    });
  }

  getMyFeatures() {
    return queryOptions({
      queryKey: this.keys.myFeatures,
      queryFn: () => this.currentUserRepo.getMyFeatures(),
      staleTime: STALE_TIME,
    });
  }

  getMyWorkspaces() {
    return queryOptions({
      queryKey: this.keys.myWorkspaces,
      queryFn: () => this.currentUserRepo.getMyWorkspaces(),
      staleTime: STALE_TIME,
    });
  }

  getMyTeams(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.myTeams(workspaceId),
      queryFn: () => this.currentUserRepo.getMyTeams(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getMyTeamRoles(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.myTeamRoles(workspaceId),
      queryFn: () => this.currentUserRepo.getMyTeamRoles(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
