import {
  Comment,
  Issue,
  Notification,
  Page,
  PageSummary,
  PriorityLevel,
  Project,
  Sprint,
  SprintStatus,
  SprintStatusType,
  Status,
  StatusType,
  Tag,
  Team,
  User,
  View,
  Workspace,
} from '@_shared/types';

const FIXED_AT = '2026-01-01T00:00:00.000Z';

let seq = 0;

export function resetFixtureIds(): void {
  seq = 0;
}

function nextId(prefix: string): string {
  return `${prefix}-${++seq}`;
}

function base(prefix: string) {
  return {
    id: nextId(prefix),
    createdAt: FIXED_AT,
    updatedAt: FIXED_AT,
    createdById: 'user-creator',
  };
}

export function makeIssue(over: Partial<Issue> = {}): Issue {
  return {
    ...base('issue'),
    title: 'An issue',
    description: '',
    issueKey: 'VEL-1',
    startDate: null,
    dueDate: null,
    order: 'm',
    assigneeId: null,
    priorityLevelId: null,
    projectId: null,
    milestoneId: null,
    sprintId: null,
    statusId: 'status-1',
    teamId: 'team-1',
    workspaceId: 'workspace-1',
    storyPoints: null,
    donePercentage: 0,
    tagIds: [],
    parentIssueId: null,
    subIssueIds: [],
    blockedByIssueIds: [],
    blockingIssueIds: [],
    duplicateOfId: null,
    customFields: {},
    ...over,
  };
}

export function makeStatus(over: Partial<Status> = {}): Status {
  return {
    ...base('status'),
    name: 'Todo',
    order: 'm',
    workspaceId: 'workspace-1',
    statusType: StatusType.Backlog,
    color: 'gray',
    ...over,
  };
}

export function makePriorityLevel(
  over: Partial<PriorityLevel> = {},
): PriorityLevel {
  return {
    ...base('priority'),
    name: 'Medium',
    order: 'm',
    workspaceId: 'workspace-1',
    icon: 'medium',
    color: 'yellow',
    ...over,
  };
}

export function makeTag(over: Partial<Tag> = {}): Tag {
  return {
    ...base('tag'),
    name: 'bug',
    color: 'red',
    workspaceId: 'workspace-1',
    ...over,
  };
}

export function makeProject(over: Partial<Project> = {}): Project {
  return {
    ...base('project'),
    name: 'A project',
    description: '',
    workspaceId: 'workspace-1',
    startDate: null,
    dueDate: null,
    priorityLevelId: null,
    teamId: 'team-1',
    latestUpdate: null,
    ...over,
  };
}

export function makeSprint(over: Partial<Sprint> = {}): Sprint {
  return {
    ...base('sprint'),
    title: 'Sprint 1',
    description: '',
    workspaceId: 'workspace-1',
    teamId: 'team-1',
    startDate: null,
    endDate: null,
    sprintStatusId: null,
    capacity: null,
    ...over,
  };
}

export function makeSprintStatus(
  over: Partial<SprintStatus> = {},
): SprintStatus {
  return {
    ...base('sprint-status'),
    name: 'Draft',
    order: 'm',
    workspaceId: 'workspace-1',
    sprintStatusType: SprintStatusType.Draft,
    color: 'gray',
    ...over,
  };
}

export function makeTeam(over: Partial<Team> = {}): Team {
  return {
    ...base('team'),
    name: 'Core',
    teamCode: 'VEL',
    description: '',
    workspaceId: 'workspace-1',
    ...over,
  };
}

export function makeWorkspace(over: Partial<Workspace> = {}): Workspace {
  return {
    ...base('workspace'),
    name: 'Acme',
    description: '',
    ...over,
  };
}

export function makeView(over: Partial<View> = {}): View {
  return {
    ...base('view'),
    name: 'My view',
    type: 'issues',
    isPrivate: false,
    payload: '{}',
    teamId: 'team-1',
    workspaceId: 'workspace-1',
    ...over,
  };
}

export function makeComment(over: Partial<Comment> = {}): Comment {
  return {
    ...base('comment'),
    content: 'A comment',
    issueId: 'issue-1',
    sprintId: null,
    parentCommentId: null,
    replies: [],
    attachments: [],
    createdBy: {
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      thumbnail: null,
    },
    ...over,
  };
}

export function makeNotification(
  over: Partial<Notification> = {},
): Notification {
  return {
    ...base('notification'),
    recipientId: 'user-1',
    issueId: 'issue-1',
    sprintId: null,
    actorId: 'user-2',
    type: 'comment',
    message: 'commented on VEL-1',
    read: false,
    readAt: null,
    ...over,
  };
}

export function makeUser(over: Partial<User> = {}): User {
  return {
    id: nextId('user'),
    createdAt: FIXED_AT,
    updatedAt: FIXED_AT,
    deletedAt: null,
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    thumbnail: null,
    ...over,
  };
}

export function makePage(over: Partial<Page> = {}): Page {
  return {
    ...base('page'),
    title: 'A page',
    content: '<p>Body</p>',
    editableBy: 'everyone',
    workspaceId: 'workspace-1',
    teamId: null,
    createdBy: makeUser({ id: 'user-creator' }),
    updatedById: null,
    ...over,
  };
}

export function makePageSummary(over: Partial<PageSummary> = {}): PageSummary {
  const { content, workspaceId, ...summary } = makePage(over as Partial<Page>);

  return summary;
}
