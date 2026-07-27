import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import {
  HlmAlertDialog,
  HlmAlertDialogImports,
} from '@spartan-ng/helm/alert-dialog';
import { IssueAttachmentMutation } from '@core/mutations';
import { AttachmentView } from '@_shared/types';

/**
 * Confirms removing one issue attachment. It has no trigger of its own — the
 * list renders a remove control per file and hands the chosen one here, so a
 * single dialog serves the whole list.
 */
@Component({
  selector: 'vel-delete-attachment-alert-dialog',
  imports: [HlmAlertDialogImports],
  templateUrl: './delete-attachment-alert-dialog.html',
  styleUrl: './delete-attachment-alert-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteAttachmentAlertDialog {
  private issueAttachmentMutationService = inject(IssueAttachmentMutation);

  readonly workspaceId = input.required<string>();
  readonly issueId = input.required<string>();

  private readonly dialog = viewChild.required(HlmAlertDialog);

  protected readonly target = signal<AttachmentView | null>(null);

  protected readonly deleteAttachmentMutation = injectMutation(() => ({
    ...this.issueAttachmentMutationService.delete(
      this.workspaceId(),
      this.issueId(),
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
