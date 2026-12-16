import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { whitespace } from '@_shared/validators';
import { apiErrorMessage } from '@_shared/utils';
import { WorkspaceMemberMutation } from '@core/mutations';

const EMPTY_MEMBER = { email: '' };

@Component({
  selector: 'vel-add-member-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmIconImports,
    HlmInputImports,
    HlmLabelImports,
    NgIcon,
    FormField,
    FormRoot,
  ],
  templateUrl: './add-member-dialog.html',
  styleUrl: './add-member-dialog.css',
  providers: [provideIcons({ lucideX, lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddMemberDialog {
  private readonly memberMutationService = inject(WorkspaceMemberMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly memberModel = signal({ ...EMPTY_MEMBER });

  readonly memberForm = form(this.memberModel, (schemaPath) => {
    required(schemaPath.email, { message: 'Email is required' });
    whitespace(schemaPath.email, { message: 'Email cannot be an empty space' });
  });

  readonly mutation = injectMutation(() => ({
    ...this.memberMutationService.add(this.workspaceId() ?? ''),
  }));

  readonly errorMessage = computed(() => {
    const error = this.mutation.error();
    return error ? apiErrorMessage(error) : null;
  });

  open() {
    // The mutation outlives the dialog portal, so clear the previous attempt's
    // error before reopening.
    this.mutation.reset();
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    if (this.memberForm().invalid()) return;

    this.mutation.mutate(
      { email: this.memberModel().email.trim() },
      {
        onSuccess: () => {
          this.close();
          this.memberForm().reset({ ...EMPTY_MEMBER });
        },
      },
    );
  }
}
