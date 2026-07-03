import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateUserRequest, User } from '../types';

@Service()
export class UserRepo {
  private http = inject(HttpClient);

  signUp(req: CreateUserRequest) {
    return lastValueFrom(this.http.post<User>('/api/signup', req));
  }

  getWorkspaceMembers(workspaceId: string) {
    return lastValueFrom(
      this.http.get<User[]>(`/api/workspaces/${workspaceId}/members`),
    );
  }
}
