import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  ChangeEmailRequest,
  ChangePasswordRequest,
  CurrentUser,
  EmailChange,
  Features,
  MyTeamRole,
  Team,
  UpdateNameRequest,
  UpdateNotificationSettingsRequest,
  Workspace,
} from '@_shared/types';

@Service()
export class CurrentUserRepo {
  private readonly http = inject(HttpClient);

  getMe() {
    return lastValueFrom(this.http.get<CurrentUser>('/api/me'));
  }

  updateName(req: UpdateNameRequest) {
    return lastValueFrom(this.http.patch<CurrentUser>('/api/me', req));
  }

  updateNotificationSettings(req: UpdateNotificationSettingsRequest) {
    return lastValueFrom(this.http.patch<CurrentUser>('/api/me', req));
  }

  updateTimeZone(timeZone: string) {
    return lastValueFrom(this.http.patch<CurrentUser>('/api/me', { timeZone }));
  }

  changePassword(req: ChangePasswordRequest) {
    return lastValueFrom(this.http.put<void>('/api/me/password', req));
  }

  uploadThumbnail(picture: Blob) {
    const form = new FormData();
    form.set('thumbnail', picture, 'thumbnail.jpg');

    return lastValueFrom(
      this.http.post<CurrentUser>('/api/me/thumbnail', form),
    );
  }

  removeThumbnail() {
    return lastValueFrom(this.http.delete<CurrentUser>('/api/me/thumbnail'));
  }

  requestEmailChange(req: ChangeEmailRequest) {
    return lastValueFrom(this.http.post<void>('/api/me/email-changes', req));
  }

  getEmailChange(token: string) {
    return lastValueFrom(
      this.http.get<EmailChange>(
        `/api/me/email-changes/${encodeURIComponent(token)}`,
      ),
    );
  }

  confirmEmailChange(token: string) {
    return lastValueFrom(
      this.http.put<CurrentUser>(
        `/api/me/email-changes/${encodeURIComponent(token)}`,
        null,
      ),
    );
  }

  deleteMe() {
    return lastValueFrom(this.http.delete<void>('/api/me'));
  }

  getMyFeatures() {
    return lastValueFrom(this.http.get<Features>('/api/me/features'));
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
