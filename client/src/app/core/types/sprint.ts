export type Sprint = {
  id: number;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  status: string;
  workspaceId: number;
};

export type CreateSprintRequest = Omit<Sprint, 'id'>;

export type UpdateSprintRequest = Partial<Omit<Sprint, 'id' | 'workspaceId'>>;
