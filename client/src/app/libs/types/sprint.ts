import { Base } from './base';

export type Sprint = Base & {
  title: string;
  description: string;
  workspaceId: string;
  startDate: string | null;
  endDate: string | null;
  sprintStatusId: string | null;
};

export type CreateSprintRequest = Pick<Sprint, 'title'> &
  Partial<Pick<Sprint, 'description' | 'startDate' | 'endDate'>>;
export type UpdateSprintRequest = Partial<
  Pick<
    Sprint,
    'title' | 'description' | 'startDate' | 'endDate' | 'sprintStatusId'
  >
>;
