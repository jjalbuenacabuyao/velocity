import { MinimalProject } from './project';

export type Workspace = {
  id: number;
  name: string;
  description: string;
  projects: MinimalProject[];
};

export type MinimalWorkspace = Omit<Workspace, 'projects'>;
