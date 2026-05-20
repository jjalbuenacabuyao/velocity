import { User } from "./user";

export type MinimalIssue = {
  id: number;
  title: string;
  description: string;
  projectId: number;
  teamId: number;
  statusId: number;
  priorityLevelId: number;
  tagIds?: number[];
  startDate?: string;
  endDate?: string;
  parentIssueId?: number;
  sprintId?: number;
  order: string;
  assignees: User[];
};

export type CreateIssueRequest = Omit<
  MinimalIssue,
  'id' | 'assignees' | 'tagIds' | 'startDate' | 'endDate'
> & {
  assigneeIds?: number[];
  tagIds?: number[];
  startDate?: string | null;
  endDate?: string | null;
};

export type UpdateIssueRequest = Partial<
  Omit<MinimalIssue, 'id' | 'assignees'>
> & {
  assigneeIds?: number[];
  tagIds?: number[];
  startDate?: string | null;
  endDate?: string | null;
};
