import { Project } from "./project";

export type Workspace = {
  id: number;
  name: string;
  description: string;
  projects: Project[]
}

export type MinimalWorkspace = Omit<Workspace, 'projects'>;