import { Component, computed, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideStar } from '@ng-icons/lucide';
import { params } from '@signality/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { FavoriteMutation } from '@core/mutations';
import { FavoriteQuery } from '@core/queries';
import { Favorite } from '@_shared/types';

@Component({
  selector: 'vel-favorite-button',
  imports: [HlmButtonImports, HlmTooltipImports, NgIcon],
  templateUrl: './favorite-button.html',
  providers: [provideIcons({ lucideStar })],
})
export class FavoriteButton {
  private readonly favoriteQuery = inject(FavoriteQuery);
  private readonly favoriteMutation = inject(FavoriteMutation);

  readonly favorite = input.required<Favorite>();

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(
    () => this.routeParams().workspaceId ?? '',
  );

  private readonly favoritesQuery = injectQuery(() => ({
    ...this.favoriteQuery.getFavorites(this.workspaceId()),
    enabled: this.workspaceId() !== '',
  }));

  private readonly changeMutation = injectMutation(() =>
    this.favoriteMutation.change(this.workspaceId()),
  );

  protected readonly isStarred = computed(() => {
    const { type, id } = this.favorite();

    return this.favoritesQuery
      .data()
      ?.some((favorite) => favorite.type === type && favorite.id === id);
  });

  protected toggle() {
    this.changeMutation.mutate({
      favorite: this.favorite(),
      starred: !this.isStarred(),
    });
  }
}
