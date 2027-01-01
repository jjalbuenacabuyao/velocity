import { Issue } from './issue';

/** An issue without story points adds none. */
export type Tally = { issues: number; points: number };

export type ReportUnit = keyof Tally;

export type SprintStanding = { scope: Tally; done: Tally };

export type SprintReport = {
  startedAt: string;
  finishedAt: string | null;
  start: SprintStanding;
  /** As each day ended, the last one as far as it got. Never empty. */
  days: ({ date: string } & SprintStanding)[];
  /** The issues in the sprint without story points. */
  unestimated: number;
};

export type SprintVelocity = {
  id: string;
  title: string;
  finishedAt: string;
  committed: Tally;
  completed: Tally;
};

export type ReportWeek = {
  /** A Monday. */
  startsOn: string;
  completed: Tally;
  medianHours: number | null;
};

export type IssueCycle = Pick<Issue, 'id' | 'issueKey' | 'title'> & {
  hours: number;
};

export type TeamReport = {
  sprints: SprintVelocity[];
  weeks: ReportWeek[];
  cycleTime: {
    medianHours: number;
    /** What 85% of the issues took at most. */
    mostHours: number;
    issues: number;
    slowest: IssueCycle[];
  } | null;
};
