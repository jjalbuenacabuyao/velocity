import { Component, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';

export type FavoriteLink = {
  id: string;
  title: string;
  icon: string;
  routerLink: string[];
};

@Component({
  selector: 'vel-favorites-group',
  imports: [HlmButtonImports, HlmSidebarImports, NgIcon, RouterLink],
  templateUrl: './favorites-group.html',
  // Without favorites it is empty, and must not leave a gap in the sidebar.
  host: { class: 'contents' },
})
export class FavoritesGroup {
  readonly links = input.required<FavoriteLink[]>();
  readonly openId = input<string>();
  readonly hasMore = input(false);
  readonly expanded = model(false);
}
