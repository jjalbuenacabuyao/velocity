import { Base } from './base';

export type PriorityLevel = Base & {
  name: string;
  order: string;
  workspaceId: string;
  icon: string;
  color: string;
};

export type CreatePriorityLevelRequest = Pick<
  PriorityLevel,
  'name' | 'icon' | 'order' | 'color'
>;
export type UpdatePriorityLevelRequest = Partial<
  Pick<PriorityLevel, 'name' | 'order' | 'icon' | 'color'>
>;
