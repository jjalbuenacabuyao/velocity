export type Status = {
  id: number;
  title: string;
  projectId: number;
}

export type CreateStatusRequest = Pick<Status, 'projectId' | 'title'>