import { User } from './user';

export type WorkspaceRole = 'admin' | 'member';

export type WorkspaceMember = User & {
  role: WorkspaceRole;
};

export type AddWorkspaceMemberRequest = {
  email: string;
};

export type UpdateWorkspaceMemberRoleRequest = {
  role: WorkspaceRole;
};
