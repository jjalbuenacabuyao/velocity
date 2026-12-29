import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { FavoriteRepo } from '@core/api/favorite-repo';
import { FavoriteQuery } from '@core/queries';
import { Favorite } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

type FavoriteChange = { favorite: Favorite; starred: boolean };

@Service()
export class FavoriteMutation {
  private favoriteRepo = inject(FavoriteRepo);
  private favoriteQuery = inject(FavoriteQuery);
  private queryClient = inject(QueryClient);

  readonly keys = {
    change: ['favorite', 'change'],
  };

  change(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.change,
      // One at a time, so that quick clicks on a star are saved in order.
      scope: { id: 'change-favorites' },
      mutationFn: ({ favorite, starred }: FavoriteChange) =>
        starred
          ? this.favoriteRepo.addFavorite(workspaceId, favorite)
          : this.favoriteRepo.removeFavorite(workspaceId, favorite),
      onMutate: async (change) => {
        await this.queryClient.cancelQueries({
          queryKey: this.favoriteQuery.keys.favorites(workspaceId),
        });
        this.apply(workspaceId, change);
      },
      onError: (error, { favorite, starred }) => {
        this.apply(workspaceId, { favorite, starred: !starred });
        toast.error(apiErrorMessage(error));
      },
      onSettled: () => {
        // Refetching while other changes wait would undo them on screen.
        const pending = this.queryClient.isMutating({
          mutationKey: this.keys.change,
        });
        if (pending > 1) return;

        this.queryClient.invalidateQueries({
          queryKey: this.favoriteQuery.keys.favorites(workspaceId),
        });
      },
    });
  }

  private apply(workspaceId: string, { favorite, starred }: FavoriteChange) {
    this.queryClient.setQueryData(
      this.favoriteQuery.keys.favorites(workspaceId),
      (old?: Favorite[]) => {
        if (!old) return old;

        const others = old.filter(
          ({ type, id }) => type !== favorite.type || id !== favorite.id,
        );

        return starred ? [favorite, ...others] : others;
      },
    );
  }
}
