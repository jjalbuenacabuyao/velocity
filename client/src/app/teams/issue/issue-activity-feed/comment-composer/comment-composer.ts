import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Editor } from '../../../../libs/ui/editor/editor';
import { UserAvatar } from '../../../../libs/ui/user-avatar/user-avatar';
import { CommentMutation } from '../../../../libs/mutations';
import { CurrentUserQuery } from '../../../../libs/queries';
import { Comment } from '../../../../libs/types';

@Component({
  selector: 'vel-comment-composer',
  imports: [Editor, HlmButtonImports, UserAvatar],
  templateUrl: './comment-composer.html',
  styleUrl: './comment-composer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentComposer {
  private commentMutationService = inject(CommentMutation);
  private currentUserQuery = inject(CurrentUserQuery);

  readonly workspaceId = input.required<string>();
  readonly issueId = input.required<string>();
  readonly parentCommentId = input<string>();

  readonly posted = output<Comment>();
  readonly cancelled = output<void>();

  readonly draft = signal('');

  readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());

  readonly createCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.create(this.workspaceId(), this.issueId()),
  }));

  post(): void {
    if (this.draft() === '' || this.createCommentMutation.isPending()) return;

    this.createCommentMutation.mutate(
      { content: this.draft(), parentCommentId: this.parentCommentId() },
      {
        onSuccess: (comment) => {
          this.draft.set('');
          this.posted.emit(comment);
        },
      },
    );
  }

  cancel(): void {
    this.draft.set('');
    this.cancelled.emit();
  }
}
