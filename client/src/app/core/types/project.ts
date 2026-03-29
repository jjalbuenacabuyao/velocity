export type MinimalProject = {
  id: number;
  name: string;
  description: string;
  projectCode: string;
  isPublic: boolean;
  projectLeadId?: number;
  defaultStatusId?: number | null;
  defaultPriorityLevelId?: number | null;
};

export type CreateProjectRequest = Omit<MinimalProject, 'id'> & {
  workspaceId: number;
};

export type UpdateProjectDefaultsRequest = {
  defaultStatusId?: number | null;
  defaultPriorityLevelId?: number | null;
};
