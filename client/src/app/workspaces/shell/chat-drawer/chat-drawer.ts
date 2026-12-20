import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  model,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSend, lucideX } from '@ng-icons/lucide';
import { params } from '@signality/core';
import { injectMutation } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { ChatMutation } from '@core/mutations/chat-mutation';
import { ChatMessage } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

// The server takes 20 messages; an odd number starts on a question.
const HISTORY = 19;

@Component({
  selector: 'vel-chat-drawer',
  imports: [NgIcon, HlmButtonImports, HlmTextareaImports],
  providers: [provideIcons({ lucideSend, lucideX })],
  templateUrl: './chat-drawer.html',
  // The panel is then an item of the shell's flex row, and stretches in it.
  host: { class: 'contents' },
})
export class ChatDrawer {
  private readonly chatMutation = inject(ChatMutation);
  private readonly router = inject(Router);
  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  protected readonly messages = linkedSignal({
    source: this.workspaceId,
    computation: (): ChatMessage[] => [],
  });
  protected readonly draft = linkedSignal({
    source: this.workspaceId,
    computation: () => '',
  });

  readonly open = model(false);
  private opener: HTMLElement | null = null;
  protected readonly send = injectMutation(() => this.chatMutation.send());

  protected readonly pending = computed(
    () =>
      this.send.isPending() &&
      this.send.variables()?.workspaceId === this.workspaceId(),
  );
  protected readonly error = computed(() =>
    this.send.isError() &&
    this.send.variables()?.workspaceId === this.workspaceId()
      ? apiErrorMessage(
          this.send.error(),
          'The assistant could not answer. Please try again.',
        )
      : undefined,
  );

  private readonly question =
    viewChild<ElementRef<HTMLTextAreaElement>>('question');

  private readonly focusQuestion = afterRenderEffect(() => {
    const question = this.question()?.nativeElement;
    if (!question) return;

    // Whatever opened the drawer gets the focus back when it's closed here.
    this.opener = document.activeElement as HTMLElement | null;
    // It is still sliding in, and scrolling to it would drag the whole page.
    question.focus({ preventScroll: true });
  });

  private readonly log = viewChild<ElementRef<HTMLElement>>('log');

  private readonly followConversation = afterRenderEffect(() => {
    this.messages();
    this.pending();
    const log = this.log()?.nativeElement;
    if (log) log.scrollTop = log.scrollHeight;
  });

  protected close() {
    this.open.set(false);
    this.opener?.focus();
  }

  /** Follows a link in a reply without reloading the app. */
  protected openLink(event: MouseEvent) {
    const link = (event.target as Element).closest('a');
    const url = link?.getAttribute('href');
    const newTab = event.ctrlKey || event.metaKey || event.shiftKey;
    if (!url?.startsWith('/workspaces/') || newTab) return;

    event.preventDefault();
    void this.router.navigateByUrl(url);
    // The drawer covers a phone's whole screen, so it would hide the page.
    if (window.matchMedia('(width < 40rem)').matches) this.close();
  }

  protected submit(event: Event) {
    event.preventDefault();

    const workspaceId = this.workspaceId();
    const text = this.draft().trim();
    if (!workspaceId || !text || this.pending()) return;

    const asked: ChatMessage[] = [...this.messages(), { role: 'user', text }];
    this.messages.set(asked);
    this.draft.set('');

    this.send.mutate(
      { workspaceId, messages: asked.slice(-HISTORY) },
      {
        onSuccess: (reply) => {
          if (this.workspaceId() !== workspaceId) return;
          this.messages.set([...asked, reply]);
        },
        onError: () => {
          if (this.workspaceId() !== workspaceId) return;
          // The question goes back to the box, so it can be sent again.
          this.messages.set(asked.slice(0, -1));
          this.draft.set(text);
        },
      },
    );
  }

  protected onEnter(event: Event) {
    const { shiftKey, isComposing } = event as KeyboardEvent;
    if (!shiftKey && !isComposing) this.submit(event);
  }
}
