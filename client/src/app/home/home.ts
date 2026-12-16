import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { Session } from '@core/auth';
import { CurrentUserQuery } from '@core/queries';

/** Where a signed-in user lands until workspaces run on the new server. */
@Component({
  selector: 'vel-home',
  imports: [HlmCardImports, HlmButtonImports],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly currentUserQuery = inject(CurrentUserQuery);

  protected readonly me = injectQuery(() => this.currentUserQuery.getMe());

  async logout() {
    await this.session.logout();
    await this.router.navigate(['/login']);
  }
}
