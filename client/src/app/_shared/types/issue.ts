import { Base } from './base';
import { CustomFieldValues } from './custom-field';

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
  milestoneId: string | null;
  sprintId: string | null;
  statusId: string;
  teamId: string;
  workspaceId: string;
  storyPoints: number | null;
  donePercentage: number;
  tagIds: string[];
  customFields: CustomFieldValues;
  parentIssueId: string | null;
  // Null as well when the user can't see the parent.
  parent?: IssueReference | null;
  subIssueIds: string[];
  blockedByIssueIds: string[];
  blockingIssueIds: string[];
  // The original, for an issue that is a duplicate.
  duplicateOfId: string | null;
};

export type IssueReference = Pick<Issue, 'id' | 'issueKey' | 'title'>;

export type CreateIssueRequest = Omit<
  Issue,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'deletedAt'
  | 'createdById'
  | 'issueKey'
  | 'workspaceId'
  | 'parent'
  | 'subIssueIds'
  | 'blockedByIssueIds'
  | 'blockingIssueIds'
  | 'duplicateOfId'
  | 'storyPoints'
  | 'donePercentage'
  // The server puts a new issue after the workspace's others.
  | 'order'
>;
export type UpdateIssueRequest = Partial<
  Omit<CreateIssueRequest, 'customFields'>
> & {
  // Only the fields to change, with null to clear one.
  customFields?: Record<string, string | null>;
  order?: string;
  storyPoints?: number | null;
  donePercentage?: number;
};

// The fields that can be changed for several of a team's issues at once.
export type IssueChanges = Pick<
  UpdateIssueRequest,
  'sprintId' | 'statusId' | 'priorityLevelId' | 'assigneeId' | 'projectId'
>;

export type UpdateIssuesRequest = IssueChanges & {
  issueIds: string[];
  // An order for each issue, to rank them.
  orders?: string[];
};

// Dependencies are updated through the dedicated
// `PATCH /issues/:id/dependencies` endpoint, not the generic issue update.
export type UpdateIssueDependenciesRequest = {
  blockedByIssueIds?: string[];
  blockingIssueIds?: string[];
  // Also gives the issue a Duplicate status.
  duplicateOfId?: string | null;
};

export type IssueListPage = {
  items: Issue[];
  nextCursor: string | null;
};

export type IssueGroupCount = {
  groupKey: string;
  count: number;
  storyPointsSum: number;
  unestimated: number;
};

// Response from a group-summary endpoint (`GET .../issues/summary`):
// the number of issues, their story-point sum and how many have no points, for
// each group and for all of them (used for sprint capacity, since they can't be
// derived from a partial page). `unscheduled` counts the unfinished issues that
// have neither a start nor a due date.
export type IssueSummaryResponse = {
  groups: IssueGroupCount[];
  total: number;
  storyPointsSum: number;
  unestimated: number;
  unscheduled: number;
};
