import { Issue, IssueReference } from './issue';

export type ScrumTaskIssue = IssueReference & Pick<Issue, 'teamId'>;

export type ScrumRepeat = {
  /** From 1, a Monday, to 7. */
  weekdays: number[];
  /** How many weeks apart. */
  weeks: number;
  /** The last date it can be on, or null if it goes on. */
  endsOn: string | null;
};

/** How a task repeats, and which of its days this one is. */
export type ScrumTaskSeries = ScrumRepeat & {
  id: string;
  /** The day it is by rights, whatever day it has been moved to. */
  occursOn: string;
};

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
  series: ScrumTaskSeries | null;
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

export type CreateScrumSeriesRequest = CreateScrumTaskRequest &
  ScrumRepeat & {
    timeZone: string;
    /** A task that becomes the first day. Only then does isDone count. */
    taskId?: string;
  };

export type UpdateScrumDayRequest = UpdateScrumTaskRequest & {
  /** Makes this day a task of its own, and the last one. */
  stopsRepeating?: boolean;
};

/** For a day and those after it, but isDone for that day alone. */
export type UpdateScrumSeriesRequest = Partial<
  Omit<CreateScrumSeriesRequest, 'taskId'>
>;

/** Which days of a repeating task a change is for. */
export type ChangeScope = 'one' | 'later';
