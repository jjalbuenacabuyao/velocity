import { Base } from './base';

export type Issue = Base & {
  title: string;
  description: string;
  issueKey: string;
  startDate: string | null;
  dueDate: string | null;
  order: string;
  assigneeId: string | null;
  priorityLevelId: string | null;
  projectId: string | null;
  sprintId: string | null;
  statusId: string;
  teamId: string;
  workspaceId: string;
  tagIds: string[];
  parentIssueId: string | null;
  subIssueIds: string[];
};

export type CreateIssueRequest = Omit<
  Issue,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'deletedAt'
  | 'createdById'
  | 'issueKey'
  | 'workspaceId'
  | 'subIssueIds'
>;
export type UpdateIssueRequest = Partial<CreateIssueRequest>;
