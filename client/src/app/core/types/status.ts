import { StatusType } from '@core/constants';

export type Status = {
  id: number;
  title: string;
  order: string;
  type: StatusType;
  workspaceId: number;
};

export type CreateStatusRequest = Pick<Status, 'workspaceId' | 'title' | 'order' | 'type'>;

export type UpdateStatusRequest = Partial<Omit<Status, 'id' | 'workspaceId'>>;
