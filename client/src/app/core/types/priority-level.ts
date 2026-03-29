export type PriorityLevel = {
  id: number;
  title: string;
  order: string;
  projectId: number;
}

export type CreatePriorityLevelRequest = Pick<PriorityLevel, 'projectId' | 'title' | 'order'>;

export type UpdatePriorityLevelRequest = Partial<Omit<PriorityLevel, 'id' | 'projectId'>>;