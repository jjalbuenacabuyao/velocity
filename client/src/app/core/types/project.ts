export type MinimalProject = {
  id: number;
  name: string;
  description: string;
  projectCode: string;
  isPublic: boolean;
  projectLeadId?: number;
};

export type CreateProjectRequest = Omit<MinimalProject, 'id'> & {
  workspaceId: number;
};
