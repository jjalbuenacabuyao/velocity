import { Base } from './base';

export type ViewType = 'issues' | 'sprints';

export type View = Base & {
  name: string;
  type: ViewType;
  isPrivate: boolean;
  payload: string;
  teamId: string | null;
  workspaceId: string;
};

export type CreateViewRequest = Pick<View, 'name' | 'type' | 'payload'> &
  Partial<Pick<View, 'isPrivate'>>;
export type UpdateViewRequest = Partial<
  Pick<View, 'name' | 'isPrivate' | 'payload'>
>;
