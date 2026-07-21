import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  AddWorkspaceMemberRequest,
  CreateUserRequest,
  UpdateWorkspaceMemberRoleRequest,
  User,
  WorkspaceMember,
} from '@_shared/types';

@Service()
export class UserRepo {
  private http = inject(HttpClient);

  signUp(req: CreateUserRequest) {
    return lastValueFrom(this.http.post<User>('/api/signup', req));
  }

  getWorkspaceMembers(workspaceId: string) {
    return lastValueFrom(
      this.http.get<WorkspaceMember[]>(
        `/api/workspaces/${workspaceId}/members`,
      ),
    );
  }

  addWorkspaceMember(workspaceId: string, req: AddWorkspaceMemberRequest) {
    return lastValueFrom(
      this.http.post<WorkspaceMember>(
        `/api/workspaces/${workspaceId}/members`,
        req,
      ),
    );
  }

  updateWorkspaceMemberRole(
    workspaceId: string,
    userId: string,
    req: UpdateWorkspaceMemberRoleRequest,
  ) {
    return lastValueFrom(
      this.http.patch<WorkspaceMember>(
        `/api/workspaces/${workspaceId}/members/${userId}`,
        req,
      ),
    );
  }

  removeWorkspaceMember(workspaceId: string, userId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/members/${userId}`),
    );
  }
}
