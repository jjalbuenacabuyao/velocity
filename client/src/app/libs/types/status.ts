import { Base } from './base';
import { StatusType } from './status-type';

export type Status = Base & {
  name: string;
  order: string;
  workspaceId: string;
  statusType: StatusType;
};

export type CreateStatusRequest = Pick<Status, 'name' | 'statusType'>;
export type UpdateStatusRequest = Pick<Status, 'name'>;
