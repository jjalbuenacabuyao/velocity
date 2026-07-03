import { Base } from './base';

export type Project = Base & {
  name: string;
  description: string;
  workspaceId: string;
  targetDate: string | null;
  priorityLevelId: string | null;
};

export type CreateProjectRequest = Pick<Project, 'name' | 'description'> &
  Partial<Pick<Project, 'targetDate' | 'priorityLevelId'>>;
export type UpdateProjectRequest = Partial<
  Pick<Project, 'name' | 'description' | 'targetDate' | 'priorityLevelId'>
>;
