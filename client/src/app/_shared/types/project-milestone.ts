import { Base } from './base';

export type ProjectMilestone = Base & {
  projectId: string;
  name: string;
  dueDate: string | null;
};

export type MilestoneProgress = ProjectMilestone & {
  issueCount: number;
  doneIssueCount: number;
  donePercentage: number;
};

export type SaveMilestoneRequest = Pick<ProjectMilestone, 'name' | 'dueDate'>;
