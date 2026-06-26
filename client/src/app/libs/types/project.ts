import { Base } from './base';

export type Project = Base & {
  name: string;
  description: string;
  workspaceId: string;
};
