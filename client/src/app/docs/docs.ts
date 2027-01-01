import { afterNextRender, Component, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { Session } from '@core/auth';
import { PublicHeader } from '@_shared/ui-widgets/public-header/public-header';
import { SCREENSHOTS } from '@_shared/ui-widgets/screenshot/screenshot';
import { TableOfContents } from '@_shared/ui-widgets/table-of-contents/table-of-contents';
import { DocsFigure } from './docs-figure/docs-figure';
import { SHOTS } from './screens';

/** What each team role may do. */
const TEAM_ROLES = [
  ['See the team’s issues', 'All', 'All', 'Their own'],
  ['Create issues', 'Yes', 'Yes', 'Yes'],
  ['Edit and delete issues', 'All', 'All', 'Their own'],
  ['Link blocking issues', 'Yes', 'Yes', 'No'],
  ['Plan sprints', 'Yes', 'Yes', 'No'],
  ['See reports and burndowns', 'Yes', 'Yes', 'No'],
  ['Manage sprints and projects', 'Yes', 'No', 'No'],
  ['Invite and manage members', 'Yes', 'No', 'No'],
].map(([task, lead, member, reporter]) => ({ task, lead, member, reporter }));

@Component({
  selector: 'vel-docs',
  imports: [
    RouterLink,
    HlmButtonImports,
    HlmTableImports,
    PublicHeader,
    TableOfContents,
    DocsFigure,
  ],
  templateUrl: './docs.html',
  styleUrls: ['../_shared/styles/public-page.css', './docs.css'],
  providers: [
    { provide: SCREENSHOTS, useValue: { folder: 'docs-shots', shots: SHOTS } },
  ],
})
export class Docs {
  private readonly session = inject(Session);

  protected readonly teamRoles = TEAM_ROLES;

  protected readonly signedIn = resource({
    loader: () => this.session.isSignedIn(),
  });

  // The page is loaded lazily, so it isn't there yet when the browser looks for
  // the section that the address names.
  private readonly openSection = afterNextRender(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  });
}
