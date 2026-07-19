import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { DateTime } from 'luxon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePencil, lucideReply } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { Editor } from '../../../../libs/ui/editor/editor';
import { UserAvatar } from '../../../../libs/ui/user-avatar/user-avatar';
import { CommentMutation } from '../../../../libs/mutations';
import { Comment } from '../../../../libs/types';
import { DeleteCommentAlertDialog } from '../delete-comment-alert-dialog/delete-comment-alert-dialog';

@Component({
  selector: 'vel-comment-item',
  imports: [
    Editor,
    HlmButtonImports,
    HlmTooltipImports,
    NgIcon,
    UserAvatar,
    DeleteCommentAlertDialog,
  ],
  templateUrl: './comment-item.html',
  styleUrl: './comment-item.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucidePencil, lucideReply })],
})
export class CommentItem {
  private commentMutationService = inject(CommentMutation);

  readonly comment = input.required<Comment>();
  readonly isReply = input(false);
  readonly currentUserId = input<string>();
  readonly workspaceId = input.required<string>();
  readonly issueId = input.required<string>();
  readonly editing = input(false);
  readonly actionsDisabled = input(false);

  readonly replyToggled = output<void>();
  readonly editRequested = output<void>();
  readonly editCancelled = output<void>();
  readonly editSaved = output<void>();

  readonly isOwn = computed(
    () => this.currentUserId() === this.comment().createdBy.id,
  );

  readonly editDraft = signal('');

  readonly updateCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.update(
      this.workspaceId(),
      this.issueId(),
      this.comment().id,
    ),
  }));

  getActorName(): string {
    const author = this.comment().createdBy;
    return `${author.firstName} ${author.lastName}`;
  }

  getRelativeTime(): string | null {
    return DateTime.fromISO(this.comment().createdAt).toRelative();
  }

  startEdit(): void {
    this.editDraft.set(this.comment().content);
    this.editRequested.emit();
  }

  saveEdit(): void {
    if (this.editDraft() === '' || this.updateCommentMutation.isPending()) {
      return;
    }

    this.updateCommentMutation.mutate(
      { content: this.editDraft() },
      { onSuccess: () => this.editSaved.emit() },
    );
  }

  cancelEdit(): void {
    this.editCancelled.emit();
  }
}
