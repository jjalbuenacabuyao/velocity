import { Clipboard } from '@angular/cdk/clipboard';
import { signal } from '@angular/core';
import { codeElement } from './code-blocks';
import { CODE_BLOCK_CLASS, Position } from './editor-options';
import { EditorSelection } from './editor-selection';

/** The copy button over whichever code block is hovered or holds the caret. */
export class CodeCopy {
  readonly position = signal<Position | null>(null);
  readonly copied = signal(false);

  private hovered: HTMLElement | null = null;
  private caret: HTMLElement | null = null;
  private target: HTMLElement | null = null;
  private resetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly clipboard: Clipboard,
    private readonly shell: () => HTMLElement | null,
    private readonly selection: EditorSelection,
  ) {}

  hover(element: EventTarget | null): void {
    this.hovered =
      element instanceof HTMLElement
        ? element.closest<HTMLElement>(`pre.${CODE_BLOCK_CLASS}`)
        : null;
  }

  unhover(): void {
    this.hovered = null;
  }

  /** Lets go of every block, for when the content has been replaced. */
  reset(): void {
    this.hovered = null;
    this.caret = null;
    this.target = null;
    this.position.set(null);
  }

  sync(): void {
    this.caret = this.selection.codeBlockAncestor();
    const target = this.hovered ?? this.caret;

    if (target !== this.target) {
      this.target = target;
      this.clearResetTimer();
      this.copied.set(false);
    }

    const shell = this.shell();
    if (!target || !target.isConnected || !shell) {
      this.position.set(null);
      return;
    }

    const blockRect = target.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    this.position.set({
      top: blockRect.top - shellRect.top + 6,
      left: blockRect.right - shellRect.left - 6,
    });
  }

  copy(): void {
    const target = this.hovered ?? this.caret;
    if (!target) {
      return;
    }

    const text = (codeElement(target).textContent ?? '').replace(/\n$/, '');
    if (!this.clipboard.copy(text)) {
      return;
    }

    this.clearResetTimer();
    this.copied.set(true);
    this.resetTimer = setTimeout(() => this.copied.set(false), 1500);
  }

  clearResetTimer(): void {
    if (this.resetTimer !== null) {
      clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }
  }
}
