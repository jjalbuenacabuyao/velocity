import {
  lucideBox,
  lucideFileText,
  lucideLayers2,
  lucideOrbit,
  lucideUsersRound,
} from '@ng-icons/lucide';
import { Favorite, FavoriteType } from '@_shared/types';

export const ITEM_ICONS: Record<FavoriteType, string> = {
  issue: lucideLayers2,
  page: lucideFileText,
  project: lucideBox,
  sprint: lucideOrbit,
  team: lucideUsersRound,
};

/** The route of a favorite or a search result, below its workspace's. */
export function itemLink({
  type,
  id,
  teamId,
}: Pick<Favorite, 'type' | 'id' | 'teamId'>): string[] {
  if (type === 'team') return ['teams', id];
  // Everyone in the workspace may open a project, but not its team.
  if (type === 'project' || teamId === null) return [`${type}s`, id];

  return ['teams', teamId, `${type}s`, id];
}
