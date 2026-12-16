import { Clipboard } from '@angular/cdk/clipboard';
import {
  AfterViewInit,
  Directive,
  ElementRef,
  OnDestroy,
  inject,
} from '@angular/core';
import { lucideCheck, lucideCopy } from '@ng-icons/lucide';

const ATTACHED_FLAG = 'copyAttached';
const COPY_RESET_MS = 1500;

/**
 * Attaches a copy button to every code block inside a read-only render of
 * editor content (i.e. a host bound with `[innerHTML]`).
 */
@Directive({
  selector: '[velCodeBlockActions]',
})
export class CodeBlockActions implements AfterViewInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly clipboard = inject(Clipboard);
  private observer: MutationObserver | null = null;
  private readonly resetTimers = new Map<
    HTMLElement,
    ReturnType<typeof setTimeout>
  >();

  ngAfterViewInit(): void {
    this.attachButtons();

    // The bound HTML is replaced wholesale whenever the content changes, so
    // re-scan rather than assuming a one-shot render.
    this.observer = new MutationObserver(() => this.attachButtons());
    this.observer.observe(this.host.nativeElement, {
      childList: true,
      subtree: true,
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    for (const timer of this.resetTimers.values()) {
      clearTimeout(timer);
    }
    this.resetTimers.clear();
  }

  private attachButtons(): void {
    const blocks =
      this.host.nativeElement.querySelectorAll<HTMLElement>('pre.code-block');

    for (const block of Array.from(blocks)) {
      if (block.dataset[ATTACHED_FLAG] === 'true') {
        continue;
      }

      block.dataset[ATTACHED_FLAG] = 'true';
      block.appendChild(this.createButton(block));
    }
  }

  private createButton(block: HTMLElement): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-block-copy';
    button.setAttribute('aria-label', 'Copy code');
    // Static markup from @ng-icons, not user content.
    button.innerHTML = lucideCopy;
    button.addEventListener('click', () => this.copy(block, button));
    return button;
  }

  private copy(block: HTMLElement, button: HTMLButtonElement): void {
    const code = block.querySelector('code') ?? block;
    if (!this.clipboard.copy((code.textContent ?? '').replace(/\n$/, ''))) {
      return;
    }

    const existing = this.resetTimers.get(button);
    if (existing) {
      clearTimeout(existing);
    }

    button.innerHTML = lucideCheck;
    button.setAttribute('aria-label', 'Copied');
    button.dataset['copied'] = 'true';

    this.resetTimers.set(
      button,
      setTimeout(() => {
        button.innerHTML = lucideCopy;
        button.setAttribute('aria-label', 'Copy code');
        delete button.dataset['copied'];
        this.resetTimers.delete(button);
      }, COPY_RESET_MS),
    );
  }
}
