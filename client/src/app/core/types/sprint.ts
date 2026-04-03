export type Sprint = {
  id: number;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  status: string;
  issuesCount: number;
  workspaceId: number;
};

export type CreateSprintRequest = Omit<Sprint, 'id' | 'issuesCount'>;

export type UpdateSprintRequest = Partial<Omit<Sprint, 'id' | 'workspaceId'>>;
