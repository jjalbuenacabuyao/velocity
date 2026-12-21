import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import {
  HlmAlertDialog,
  HlmAlertDialogImports,
} from '@spartan-ng/helm/alert-dialog';
import { AttachmentMutation } from '@core/mutations';
import { AttachmentView, Thread } from '@_shared/types';

@Component({
  selector: 'vel-delete-attachment-alert-dialog',
  imports: [HlmAlertDialogImports],
  templateUrl: './delete-attachment-alert-dialog.html',
  styleUrl: './delete-attachment-alert-dialog.css',
})
export class DeleteAttachmentAlertDialog {
  private attachmentMutationService = inject(AttachmentMutation);

  readonly workspaceId = input.required<string>();
  readonly thread = input.required<Thread>();

  private readonly dialog = viewChild.required(HlmAlertDialog);

  protected readonly target = signal<AttachmentView | null>(null);

  protected readonly deleteAttachmentMutation = injectMutation(() => ({
    ...this.attachmentMutationService.delete(
      this.workspaceId(),
      this.thread(),
      this.targetId(),
    ),
  }));

  private readonly targetId = computed(() => this.target()?.id ?? '');

  open(attachment: AttachmentView): void {
    this.target.set(attachment);
    this.dialog().open();
  }

  protected delete(): void {
    if (!this.target()) return;

    this.deleteAttachmentMutation.mutate();
  }
}
