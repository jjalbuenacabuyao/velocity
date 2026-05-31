import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { User, Workspace } from '../types';

@Injectable({
  providedIn: 'root',
})
export class CurrentUserRepo {
  private readonly http = inject(HttpClient);

  getMe() {
    return lastValueFrom(this.http.get<User>("/api/me"))
  }

  getMyWorkspaces() {
    return lastValueFrom(this.http.get<Workspace[]>("/api/me/workspaces"))
  }
}
