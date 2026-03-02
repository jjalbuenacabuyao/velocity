import { User } from "./user";

export type MinimalIssue = {
  id: number;
  title: number;
  description: string;
  projectId: number;
  statusId: number;
  priorityLevelId: number;
  startDate?: string;
  endDate?: string;
  parentIssueId?: number;
  sprintId?: number;
  assignees: User[];
};

export type CreateIssueRequest = Omit<MinimalIssue, 'id'>;