import { MinimalProject } from './project';

export type Workspace = {
  id: number;
  name: string;
  description: string;
  defaultStatusId?: number | null;
  defaultPriorityLevelId?: number | null;
  projects: MinimalProject[];
};

export type MinimalWorkspace = Omit<Workspace, 'projects'>;

export type UpdateWorkspaceDefaultsRequest = {
  defaultStatusId?: number | null;
  defaultPriorityLevelId?: number | null;
};
