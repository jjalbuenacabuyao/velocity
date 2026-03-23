import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import supabase from '@core/auth/supabase';
import { Theme, UserRepo } from '@core/services';
import { ThumbnailDialog } from './thumbnail-dialog/thumbnail-dialog';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vel-profile-menu',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
  templateUrl: './profile-menu.html',
  styleUrl: './profile-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileMenu {
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly userRepo = inject(UserRepo);
  private readonly theme = inject(Theme);

  readonly meQuery = injectQuery(() => ({
    queryKey: ['me'],
    queryFn: () => this.userRepo.getMe(),
  }));

  protected readonly username = computed(
    () => this.meQuery.data()?.firstName + ' ' + this.meQuery.data()?.lastName,
  );
  protected readonly themeMode = this.theme.themeMode.asReadonly();
  protected readonly themeLabel = computed(() =>
    this.themeMode() === 'dark' ? 'Dark mode' : 'Light mode',
  );
  protected readonly themeIcon = computed(() =>
    this.themeMode() === 'dark' ? 'dark_mode' : 'light_mode',
  );

  readonly updateUserMutation = injectMutation(() => ({
    mutationFn: (thumbnail: string) => {
      const user = this.meQuery.data();
      if (!user) {
        throw new Error('Unable to update avatar before user data has loaded.');
      }

      return this.userRepo.updateUser({
        firstName: user.firstName,
        lastName: user.lastName,
        thumbnail,
      });
    },
    onSuccess: (user, _thumbnail, _onMutateResult, context) => {
      context.client.setQueryData(['me'], user);
    },
    onSettled: (_data, _error, _variables, _onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: ['me'] });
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

      this.updateUserMutation.mutate(thumbnail);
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
