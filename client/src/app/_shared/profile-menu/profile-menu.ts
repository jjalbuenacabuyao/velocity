import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import supabase from '@core/auth/supabase';
import { Theme } from '@core/services';
import { ThumbnailDialog } from './thumbnail-dialog/thumbnail-dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { UserQueries } from '@core/queries';
import { UserMutations } from '@core/mutations';

@Component({
  selector: 'vel-profile-menu',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
  templateUrl: './profile-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileMenu {
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly userQueries = inject(UserQueries);
  private readonly userMutations = inject(UserMutations);
  private readonly theme = inject(Theme);

  readonly meQuery = injectQuery(() => ({
    ...this.userQueries.me(),
  }));

  protected readonly username = computed(
    () => this.meQuery.data()?.firstName + ' ' + this.meQuery.data()?.lastName,
  );
  protected readonly themeMode = this.theme.themeMode.asReadonly();
  protected readonly themeLabel = computed(() =>
    this.themeMode() === 'dark' ? 'Light mode' : 'Dark mode',
  );
  protected readonly themeIcon = computed(() =>
    this.themeMode() === 'dark' ? 'light_mode' : 'dark_mode',
  );

  readonly updateUserMutation = injectMutation(() => ({
    ...this.userMutations.update(),
    onSuccess: (user, variables, onMutateResult, context) => {
      this.userMutations.update().onSuccess?.(user, variables, onMutateResult, context);
      context.client.setQueryData(['me'], user);
    },
  }));

  openThumbnailDialog() {
    const user = this.meQuery.data();
    if (!user) return;

    const dialogRef = this.dialog.open(ThumbnailDialog, {
      data: {
        thumbnail: user.thumbnail,
      },
      width: '26rem',
    });

    dialogRef.afterClosed().subscribe((thumbnail?: string) => {
      if (!thumbnail || thumbnail === user.thumbnail) return;

      this.updateUserMutation.mutate({
        thumbnail,
      });
    });
  }

  async logout() {
    await supabase.auth.signOut();
    this.router.navigate(['/login']);
  }

  protected toggleTheme() {
    this.theme.toggleTheme();
  }
}
