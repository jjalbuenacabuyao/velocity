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
  donePercentage: number;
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
  | 'donePercentage'
  // The server puts a new issue after the workspace's others.
  | 'order'
>;
export type UpdateIssueRequest = Partial<CreateIssueRequest> & {
  order?: string;
  storyPoints?: number | null;
  donePercentage?: number;
};

// Dependencies are updated through the dedicated
// `PATCH /issues/:id/dependencies` endpoint, not the generic issue update.
export type UpdateIssueDependenciesRequest = {
  blockedByIssueIds?: string[];
  blockingIssueIds?: string[];
};

export type IssueListPage = {
  items: Issue[];
  nextCursor: string | null;
};

export type IssueGroupCount = {
  groupKey: string;
  count: number;
};

// Response from a group-summary endpoint (`GET .../issues/summary`):
// per-group counts plus the distinct-issue total, story-point sum and count of
// issues without points (the last two used for sprint capacity, since they
// can't be derived from a partial page).
export type IssueSummaryResponse = {
  groups: IssueGroupCount[];
  total: number;
  storyPointsSum: number;
  unestimated: number;
};
