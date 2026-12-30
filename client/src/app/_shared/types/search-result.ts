import { Favorite, FavoriteType } from './favorite';

export type SearchResult = Omit<Favorite, 'type'> & {
  type: Exclude<FavoriteType, 'team'>;
  /** Only an issue has one. */
  issueKey: string | null;
};
