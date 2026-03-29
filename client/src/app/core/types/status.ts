export type Status = {
  id: number;
  title: string;
  order: string;
  projectId: number;
};

export type CreateStatusRequest = Pick<Status, 'projectId' | 'title' | 'order'>;

export type UpdateStatusRequest = Partial<Omit<Status, 'id' | 'projectId'>>;
