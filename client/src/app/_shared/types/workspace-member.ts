import { User } from './user';

export type WorkspaceRole = 'admin' | 'member';

export type WorkspaceMember = User & {
  role: WorkspaceRole;
};

export type UpdateWorkspaceMemberRoleRequest = {
  role: WorkspaceRole;
};
