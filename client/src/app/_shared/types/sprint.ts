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

// A status picked for a sprint that is only saved once a dialog is answered.
export type SprintStatusChange = { sprintId: string; statusId: string };

export type FinishSprintRequest = {
  sprintStatusId: string;
  // The sprint for the unfinished issues, or null for the backlog. They stay
  // where they are when it's left out.
  moveTo?: string | null;
};

export type FinishedSprint = {
  sprint: Sprint;
  moved: number;
};
