import { Issue, IssueReference } from './issue';

export type ScrumTaskIssue = IssueReference & Pick<Issue, 'teamId'>;

/** A stretch of time on someone's scrumsheet, planned or done. */
export type ScrumTask = {
  id: string;
  createdAt: string;
  updatedAt: string;
  workspaceId: string;
  userId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  /** On a date, whose midnights in UTC are then the start and the end. */
  isAllDay: boolean;
  isDone: boolean;
  color: string;
  /** Whether the owner can still be booked during the task. */
  isFree: boolean;
  issues: ScrumTaskIssue[];
};

export type CreateScrumTaskRequest = Pick<
  ScrumTask,
  | 'title'
  | 'description'
  | 'startsAt'
  | 'endsAt'
  | 'isAllDay'
  | 'isDone'
  | 'color'
  | 'isFree'
> & { issueIds: string[] };

/** What the calendar needs to draw a task that isn't saved yet. */
export type ScrumTaskDraft = Pick<
  ScrumTask,
  'title' | 'startsAt' | 'endsAt' | 'isAllDay' | 'isDone' | 'color' | 'isFree'
>;

export type UpdateScrumTaskRequest = Partial<CreateScrumTaskRequest>;
