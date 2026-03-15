import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import supabase from '../../core/auth/supabase';
import { UserRepo } from '../../core/services';
import { ThumbnailDialog } from './thumbnail-dialog/thumbnail-dialog';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vel-profile-menu',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
  templateUrl: './profile-menu.html',
  styleUrl: './profile-menu.css',
})
export class ProfileMenu {
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly userRepo = inject(UserRepo);

  readonly meQuery = injectQuery(() => ({
    queryKey: ['me'],
    queryFn: () => this.userRepo.getMe(),
  }));

  protected username = computed(() => this.meQuery.data()?.firstName + ' ' + this.meQuery.data()?.lastName);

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
}
