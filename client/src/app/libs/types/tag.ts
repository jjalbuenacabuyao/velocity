import { Base } from './base';

export type Tag = Base & {
  name: string;
  color: string;
  workspaceId: string;
};

export type CreateTagRequest = Pick<Tag, 'name' | 'color'>;
export type UpdateTagRequest = Partial<Pick<Tag, 'name' | 'color'>>;
