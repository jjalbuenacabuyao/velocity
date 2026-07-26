import { Component, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { CommentMutation } from '@core/mutations';
import { CommentAttachmentStorage } from '@core/storage/comment-attachment-storage';

@Component({
  selector: 'vel-delete-comment-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, HlmTooltipImports, NgIcon],
  templateUrl: './delete-comment-alert-dialog.html',
  styleUrl: './delete-comment-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteCommentAlertDialog {
  private commentMutationService = inject(CommentMutation);
  private attachmentStorage = inject(CommentAttachmentStorage);

  readonly commentId = input.required<string>();
  readonly workspaceId = input.required<string>();
  readonly issueId = input.required<string>();
  readonly hasReplies = input(false);
  readonly disabled = input(false);
  /** Storage objects of this comment and its replies, dropped after the delete. */
  readonly attachmentPaths = input<string[]>([]);

  readonly deleteCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.delete(
      this.workspaceId(),
      this.issueId(),
      this.commentId(),
    ),
  }));

  delete(): void {
    const paths = this.attachmentPaths();

    this.deleteCommentMutation.mutate(undefined, {
      onSuccess: () => this.attachmentStorage.remove(paths),
    });
  }
}
