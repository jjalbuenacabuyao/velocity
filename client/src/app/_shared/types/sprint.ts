import { Base } from './base';

export type Sprint = Base & {
  title: string;
  description: string;
  workspaceId: string;
  teamId: string;
  startDate: string | null;
  endDate: string | null;
  sprintStatusId: string | null;
  capacity: number | null;
};

// The team-sprints progress endpoint returns each sprint with its task counts.
export type SprintWithProgress = Sprint & {
  issueCount: number;
  doneIssueCount: number;
  donePercentage: number;
};

export type CreateSprintRequest = Pick<Sprint, 'title'> &
  Partial<
    Pick<
      Sprint,
      'description' | 'startDate' | 'endDate' | 'capacity' | 'sprintStatusId'
    >
  >;
export type UpdateSprintRequest = Partial<
  Pick<
    Sprint,
    | 'title'
    | 'description'
    | 'startDate'
    | 'endDate'
    | 'sprintStatusId'
    | 'capacity'
  >
>;
