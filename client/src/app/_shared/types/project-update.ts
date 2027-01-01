import { Base } from './base';
import { User } from './user';

export type ProjectHealth = 'on_track' | 'at_risk' | 'off_track';

export type ProjectUpdate = Base & {
  projectId: string;
  health: ProjectHealth;
  content: string;
  createdBy: Pick<User, 'id' | 'firstName' | 'lastName' | 'thumbnail'>;
};

export type LatestUpdate = Pick<ProjectUpdate, 'health' | 'createdAt'>;

export type SaveProjectUpdateRequest = Pick<
  ProjectUpdate,
  'health' | 'content'
>;
