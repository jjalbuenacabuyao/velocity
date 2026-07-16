import { Base } from './base';
import { Team } from './team';

export type Project = Base & {
  name: string;
  description: string;
  workspaceId: string;
  targetDate: string | null;
  priorityLevelId: string | null;
  teams?: Team[];
};

// The team-projects endpoint returns each project with the progress of its
// issues, counted across every team the project belongs to.
export type TeamProject = Project & {
  issueCount: number;
  doneIssueCount: number;
  donePercentage: number;
};

export type CreateProjectRequest = Pick<Project, 'name' | 'description'> &
  Partial<Pick<Project, 'targetDate' | 'priorityLevelId'>> & {
    teamIds?: string[];
  };
export type UpdateProjectRequest = Partial<
  Pick<Project, 'name' | 'description' | 'targetDate' | 'priorityLevelId'>
> & {
  teamIds?: string[];
};
