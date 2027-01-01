import {
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { CurrentUserQuery } from '@core/queries';
import { isApplePlatform } from '@_shared/utils/platform';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';

/**
 * The box that comments and project updates are written in. Its content is the
 * editor, and what has the `composerExtra`, `composerStart` or
 * `composerActions` attribute goes below it, or to either side of its footer.
 */
@Component({
  selector: 'vel-composer-card',
  imports: [UserAvatar],
  templateUrl: './composer-card.html',
  styleUrl: './composer-card.css',
  host: {
    class: 'block overflow-hidden rounded-lg border border-border bg-card',
    tabindex: '-1',
    '[class.focused]': 'focused()',
    '(focusin)': 'focused.set(true)',
    '(focusout)': 'onFocusOut($event)',
    '(keydown)': 'onKeydown($event)',
  },
})
export class ComposerCard {
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Whether there is something to send, which the hint then says how to do. */
  readonly ready = input(false);

  /** Ctrl+Enter, or Command+Enter on a Mac. */
  readonly sent = output<void>();

  protected readonly focused = signal(false);
  protected readonly sendHint = `${isApplePlatform() ? '⌘' : 'Ctrl'}⏎ to send`;

  protected readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && this.host.nativeElement.contains(next)) return;

    this.focused.set(false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      this.sent.emit();
    }
  }
}
