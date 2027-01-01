import { Base } from './base';

export type IssueTemplate = Base & {
  workspaceId: string;
  name: string;
  title: string;
  description: string;
  statusId: string | null;
  priorityLevelId: string | null;
  assigneeId: string | null;
  tagIds: string[];
};

export type SaveIssueTemplateRequest = Pick<
  IssueTemplate,
  | 'name'
  | 'title'
  | 'description'
  | 'statusId'
  | 'priorityLevelId'
  | 'assigneeId'
  | 'tagIds'
>;
