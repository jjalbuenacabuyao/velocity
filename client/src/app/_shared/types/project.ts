import { Base } from './base';
import { LatestUpdate } from './project-update';
import { Team } from './team';

export type Project = Base & {
  name: string;
  description: string;
  workspaceId: string;
  startDate: string | null;
  dueDate: string | null;
  priorityLevelId: string | null;
  teamId: string;
  team?: Team;
  latestUpdate: LatestUpdate | null;
};

export type TeamProject = Project & {
  issueCount: number;
  doneIssueCount: number;
  donePercentage: number;
};

export type CreateProjectRequest = Pick<
  Project,
  'name' | 'description' | 'teamId'
> &
  Partial<Pick<Project, 'startDate' | 'dueDate' | 'priorityLevelId'>>;
export type UpdateProjectRequest = Partial<
  Pick<
    Project,
    | 'name'
    | 'description'
    | 'startDate'
    | 'dueDate'
    | 'priorityLevelId'
    | 'teamId'
  >
>;
