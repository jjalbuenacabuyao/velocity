import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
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
import { UserMutation } from '../../../../libs/mutations';
import { supabase } from '../../../../libs/auth';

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

  open() {
    this.confirmation.set('');
    this.dialog().open();
  }

  delete(ctx: { close: () => void }) {
    if (!this.canDelete()) return;

    this.deleteMutation.mutate(undefined, {
      onSuccess: async () => {
        ctx.close();
        // Mirror the sidebar logout sequence: end the Supabase session and drop
        // every cached query so no stale identity/workspace data survives the
        // now-deleted account.
        await supabase.auth.signOut();
        this.queryClient.clear();
        await this.router.navigate(['/login']);
      },
    });
  }
}
