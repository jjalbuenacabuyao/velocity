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
  storyPoints: number | null;
  tagIds: string[];
  parentIssueId: string | null;
  subIssueIds: string[];
  blockedByIssueIds: string[];
  blockingIssueIds: string[];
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
  | 'blockedByIssueIds'
  | 'blockingIssueIds'
  | 'storyPoints'
>;
export type UpdateIssueRequest = Partial<CreateIssueRequest> & {
  blockedByIssueIds?: string[];
  blockingIssueIds?: string[];
  storyPoints?: number | null;
};
