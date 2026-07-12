import { Base } from './base';
import { StatusType } from './status-type';

export type Status = Base & {
  name: string;
  order: string;
  workspaceId: string;
  statusType: StatusType;
  color: string;
};

export type CreateStatusRequest = Pick<
  Status,
  'name' | 'order' | 'statusType' | 'color'
>;
export type UpdateStatusRequest = Partial<
  Pick<Status, 'name' | 'order' | 'color'>
>;
