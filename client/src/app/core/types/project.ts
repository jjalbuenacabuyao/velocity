export type MinimalProject = {
  id: number;
  name: string;
  description: string;
  isPublic: boolean;
  projectLeadId?: number;
};

export type CreateProjectRequest = Omit<MinimalProject, 'id'> & {
  workspaceId: number;
};
