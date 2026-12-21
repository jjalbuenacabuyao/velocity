import { Component, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { CommentMutation } from '@core/mutations';

import { Thread } from '@_shared/types';

@Component({
  selector: 'vel-delete-comment-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, HlmTooltipImports, NgIcon],
  templateUrl: './delete-comment-alert-dialog.html',
  styleUrl: './delete-comment-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteCommentAlertDialog {
  private commentMutationService = inject(CommentMutation);

  readonly commentId = input.required<string>();
  readonly workspaceId = input.required<string>();
  readonly thread = input.required<Thread>();
  readonly hasReplies = input(false);
  readonly disabled = input(false);

  readonly deleteCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.delete(
      this.workspaceId(),
      this.thread(),
      this.commentId(),
    ),
  }));

  delete(): void {
    this.deleteCommentMutation.mutate();
  }
}
