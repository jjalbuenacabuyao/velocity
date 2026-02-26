export type Project = {
  id: number;
  name: string;
  description: string;
  projectCode: string;
  isPublic: boolean;
  projectLeadId?: number;
}

export type CreateProjectRequest = Omit<Project, 'id'> & {
  workspaceId: number
}