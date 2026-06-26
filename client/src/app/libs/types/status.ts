import { Base } from './base';

export type Status = Base & {
  name: string;
  order: string;
  workspaceId: string;
  statusTypeId: string;
};

export type CreateStatusRequest = Pick<Status, 'name' | 'statusTypeId'>;
export type UpdateStatusRequest = Pick<Status, 'name'>;
