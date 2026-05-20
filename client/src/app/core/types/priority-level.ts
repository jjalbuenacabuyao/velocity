export type PriorityLevel = {
  id: number;
  title: string;
  order: string;
  workspaceId: number;
  icon: string;
};

export type CreatePriorityLevelRequest = Pick<
  PriorityLevel,
  'workspaceId' | 'title' | 'order' | 'icon'
>;

export type UpdatePriorityLevelRequest = Partial<Omit<PriorityLevel, 'id' | 'workspaceId'>>;
