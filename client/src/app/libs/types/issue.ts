import { Base } from "./base";

export type Issue = Base & {
  title: string;
  description: string;
  startDate?: string;
  dueDate?: string
  order: string;
  assigneeId?: string;
  priorityLevelId?: string;
  projectId?: string;
  sprintId?: string;
  statusId: string;
  teamId?: string;
  tagIds: string[];
}

export type CreateIssueRequest = Omit<Issue, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'createdById'>