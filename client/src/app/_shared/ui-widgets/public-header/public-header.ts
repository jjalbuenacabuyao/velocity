import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Logo } from '@_shared/ui-widgets/logo/logo';

/** The black bar at the top of the homepage and the documentation. */
@Component({
  selector: 'vel-public-header',
  imports: [RouterLink, RouterLinkActive, HlmButtonImports, Logo],
  templateUrl: './public-header.html',
  styleUrls: ['../../styles/public-page.css', './public-header.css'],
})
export class PublicHeader {
  readonly signedIn = input(false);
}
