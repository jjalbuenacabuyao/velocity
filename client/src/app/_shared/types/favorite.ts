export type FavoriteType = 'issue' | 'page' | 'project' | 'sprint' | 'team';

export type Favorite = {
  type: FavoriteType;
  id: string;
  /** Null for a page of the workspace. */
  teamId: string | null;
  title: string;
};
