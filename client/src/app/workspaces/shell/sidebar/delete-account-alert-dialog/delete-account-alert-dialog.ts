import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  HlmAlertDialog,
  HlmAlertDialogImports,
} from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import {
  injectMutation,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { UserMutation } from '@core/mutations';

const CONFIRMATION_WORD = 'delete';

@Component({
  selector: 'vel-delete-account-alert-dialog',
  imports: [
    HlmAlertDialogImports,
    HlmButtonImports,
    HlmInputImports,
    HlmFieldImports,
  ],
  templateUrl: './delete-account-alert-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteAccountAlertDialog {
  private readonly userMutationService = inject(UserMutation);
  private readonly router = inject(Router);
  private readonly queryClient = inject(QueryClient);

  private readonly dialog = viewChild.required(HlmAlertDialog);

  protected readonly confirmationWord = CONFIRMATION_WORD;
  readonly confirmation = signal('');
  readonly canDelete = computed(
    () => this.confirmation() === CONFIRMATION_WORD,
  );

  readonly deleteMutation = injectMutation(() => ({
    ...this.userMutationService.deleteAccount(),
  }));

  readonly errorMessage = computed(() => {
    const error = this.deleteMutation.error();
    if (!error) return null;

    // A 400 carries the server's reason, such as being a workspace's only admin.
    const refused = error instanceof HttpErrorResponse && error.status === 400;

    return (
      (refused && error.error?.message) ||
      'Could not delete your account. Please try again.'
    );
  });

  open() {
    this.confirmation.set('');
    this.deleteMutation.reset();
    this.dialog().open();
  }

  delete(ctx: { close: () => void }) {
    if (!this.canDelete()) return;

    this.deleteMutation.mutate(undefined, {
      onSuccess: async () => {
        ctx.close();
        this.queryClient.clear();
        await this.router.navigate(['/login']);
      },
    });
  }
}
