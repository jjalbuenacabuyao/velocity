import { Base } from './base';

export type Workspace = Base & {
  name: string;
  description: string;
};

export type CreateWorkspaceRequest = {
  name: string;
  description: string;
};

export type UpdateWorkspaceRequest = Partial<CreateWorkspaceRequest>;
