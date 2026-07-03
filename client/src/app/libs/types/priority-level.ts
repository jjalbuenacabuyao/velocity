import { Base } from './base';

export type PriorityLevel = Base & {
  name: string;
  order: string;
  workspaceId: string;
  icon: string;
};

export type CreatePriorityLevelRequest = Pick<
  PriorityLevel,
  'name' | 'icon' | 'order'
>;
export type UpdatePriorityLevelRequest = Partial<
  Pick<PriorityLevel, 'name' | 'icon'>
>;
