import { Project } from './project';
import { ProjectMilestone } from './project-milestone';

export type RoadmapProject = Project & {
  // Null for someone who can't see all of the project's issues.
  progress: {
    issueCount: number;
    doneIssueCount: number;
    donePercentage: number;
  } | null;
  milestones: ProjectMilestone[];
};
