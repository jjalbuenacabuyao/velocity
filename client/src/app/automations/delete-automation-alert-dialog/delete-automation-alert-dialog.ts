import {
  Component,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import {
  HlmAlertDialog,
  HlmAlertDialogImports,
} from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { params } from '@signality/core';
import { AutomationMutation } from '@core/mutations';
import { apiErrorMessage } from '@_shared/utils';

/** Asks before deleting an automation, which takes its run history too. */
@Component({
  selector: 'vel-delete-automation-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports],
  templateUrl: './delete-automation-alert-dialog.html',
  styleUrl: './delete-automation-alert-dialog.css',
})
export class DeleteAutomationAlertDialog {
  private readonly automationMutation = inject(AutomationMutation);

  readonly automationId = input.required<string>();
  readonly name = input.required<string>();
  readonly deleted = output();

  private readonly dialog = viewChild.required(HlmAlertDialog);

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(
    () => this.routeParams().workspaceId ?? '',
  );

  protected readonly deleteMutation = injectMutation(() =>
    this.automationMutation.delete(this.workspaceId()),
  );

  open() {
    this.dialog().open();
  }

  confirm() {
    this.deleteMutation.mutate(this.automationId(), {
      onSuccess: () => {
        toast.success('Automation deleted');
        this.deleted.emit();
      },
      onError: (error) =>
        toast.error('Couldn’t delete the automation', {
          description: apiErrorMessage(error),
        }),
    });
    this.dialog().close();
  }
}
