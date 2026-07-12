import { Base } from './base';
import { SprintStatusType } from './sprint-status-type';

export type SprintStatus = Base & {
  name: string;
  order: string;
  workspaceId: string;
  sprintStatusType: SprintStatusType;
  color: string;
};

export type CreateSprintStatusRequest = Pick<
  SprintStatus,
  'name' | 'order' | 'sprintStatusType' | 'color'
>;
export type UpdateSprintStatusRequest = Partial<
  Pick<SprintStatus, 'name' | 'order' | 'color'>
>;
