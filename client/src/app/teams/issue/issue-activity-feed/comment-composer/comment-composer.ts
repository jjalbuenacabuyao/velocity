import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePaperclip } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { AttachmentUploader } from '@_shared/ui-widgets/attachment-uploader/attachment-uploader';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { CommentMutation } from '@core/mutations';
import { CurrentUserQuery } from '@core/queries';
import { Comment } from '@_shared/types';

@Component({
  selector: 'vel-comment-composer',
  imports: [
    AttachmentUploader,
    Editor,
    HlmButtonImports,
    NgIcon,
    UserAvatar,
  ],
  templateUrl: './comment-composer.html',
  styleUrl: './comment-composer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucidePaperclip })],
})
export class CommentComposer {
  private commentMutationService = inject(CommentMutation);
  private currentUserQuery = inject(CurrentUserQuery);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly workspaceId = input.required<string>();
  readonly issueId = input.required<string>();
  readonly parentCommentId = input<string>();

  readonly posted = output<Comment>();
  readonly cancelled = output<void>();

  readonly draft = signal('');

  /** Drives the card's accent border, the way the design highlights the box. */
  readonly focused = signal(false);

  // Optional so the button bindings below can run before the view query
  // resolves on first render.
  private readonly uploader = viewChild(AttachmentUploader);
  private readonly editor = viewChild(Editor);

  /** A comment carrying only files is valid, so either half may be empty. */
  readonly canPost = computed(
    () =>
      this.draft() !== '' || (this.uploader()?.attachments().length ?? 0) > 0,
  );

  readonly uploading = computed(() => this.uploader()?.uploading() ?? false);

  /** Includes uploads still in flight, so the chip row reserves its space. */
  readonly hasItems = computed(() => this.uploader()?.hasItems() ?? false);

  readonly placeholder = computed(() =>
    this.parentCommentId() ? 'Write a reply...' : 'Post an update or leave a comment...',
  );

  readonly sendHint = `${isApplePlatform() ? '⌘' : 'Ctrl'}⏎ to send`;

  readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());

  readonly createCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.create(this.workspaceId(), this.issueId()),
  }));

  post(): void {
    const uploader = this.uploader();

    if (
      !this.canPost() ||
      this.uploading() ||
      this.createCommentMutation.isPending()
    ) {
      return;
    }

    this.createCommentMutation.mutate(
      {
        content: this.draft(),
        parentCommentId: this.parentCommentId(),
        attachments: uploader?.attachments(),
      },
      {
        onSuccess: (comment) => {
          this.draft.set('');
          // ⌘⏎ posts without leaving the editor, and the editor ignores value
          // changes while focused — clear it explicitly.
          this.editor()?.clear();
          uploader?.reset();
          this.posted.emit(comment);
        },
      },
    );
  }

  cancel(): void {
    this.draft.set('');
    void this.uploader()?.discard();
    this.cancelled.emit();
  }

  protected attach(): void {
    this.uploader()?.openFilePicker();
  }

  protected onFocusIn(): void {
    this.focused.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && this.host.nativeElement.contains(next)) return;

    this.focused.set(false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      this.post();
    }
  }

  // Dropping anywhere on the card attaches, not just onto the uploader row.
  protected onDragOver(event: DragEvent): void {
    this.uploader()?.onDragOver(event);
  }

  protected onDragLeave(): void {
    this.uploader()?.onDragLeave();
  }

  protected onDrop(event: DragEvent): void {
    this.uploader()?.onDrop(event);
  }
}

function isApplePlatform(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.userAgent);
}
