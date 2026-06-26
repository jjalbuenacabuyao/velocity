import { Base } from './base';

export type Tag = Base & {
  name: string;
  color: string;
  workspaceId: string;
};
