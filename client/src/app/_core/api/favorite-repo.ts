import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Favorite } from '@_shared/types';

@Service()
export class FavoriteRepo {
  private http = inject(HttpClient);

  getFavorites(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Favorite[]>(`/api/workspaces/${workspaceId}/favorites`),
    );
  }

  addFavorite(workspaceId: string, favorite: Favorite) {
    return lastValueFrom(
      this.http.post<void>(this.itemUrl(workspaceId, favorite), {}),
    );
  }

  removeFavorite(workspaceId: string, favorite: Favorite) {
    return lastValueFrom(
      this.http.delete<void>(this.itemUrl(workspaceId, favorite)),
    );
  }

  private itemUrl(workspaceId: string, { type, id }: Favorite) {
    return `/api/workspaces/${workspaceId}/${type}s/${id}/favorite`;
  }
}
