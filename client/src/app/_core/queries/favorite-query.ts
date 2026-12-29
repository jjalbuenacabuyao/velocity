import { inject, Service } from '@angular/core';
import { QueryClient, queryOptions } from '@tanstack/angular-query';
import { FavoriteRepo } from '@core/api/favorite-repo';
import { STALE_TIME } from '@core/config';

const favoritesKey = (workspaceId: string) => [
  'workspaces',
  workspaceId,
  'favorites',
];

/** For whatever renames, moves or deletes something people may have starred. */
export function invalidateFavorites(client: QueryClient, workspaceId: string) {
  client.invalidateQueries({ queryKey: favoritesKey(workspaceId) });
}

@Service()
export class FavoriteQuery {
  private favoriteRepo = inject(FavoriteRepo);

  readonly keys = { favorites: favoritesKey };

  getFavorites(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.favorites(workspaceId),
      queryFn: () => this.favoriteRepo.getFavorites(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
