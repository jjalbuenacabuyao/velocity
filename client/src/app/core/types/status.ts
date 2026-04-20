import { StatusType } from '@core/constants';

export type Status = {
  id: number;
  title: string;
  order: string;
  type: StatusType;
  projectId: number;
};

export type CreateStatusRequest = Pick<Status, 'projectId' | 'title' | 'order' | 'type'>;

export type UpdateStatusRequest = Partial<Omit<Status, 'id' | 'projectId'>>;
