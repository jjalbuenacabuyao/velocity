import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTableOfContents } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';

type Heading = {
  element: HTMLElement;
  level: number;
  text: string;
};

/** Space left above a heading that has been jumped to. */
const GAP = 16;

/**
 * Lists the headings found in `content`, keeps up as they are edited, marks the
 * one being read and scrolls to one on request. It only ever reads `content`, so
 * an editor's HTML can be saved as it is.
 *
 * Put it first inside an `@container` that wraps the whole of the scrolled
 * content: wide containers get a list down the right margin, narrow ones a
 * button that opens it.
 */
@Component({
  selector: 'vel-table-of-contents',
  imports: [NgTemplateOutlet, NgIcon, HlmButtonImports, HlmPopoverImports],
  viewProviders: [provideIcons({ lucideTableOfContents })],
  templateUrl: './table-of-contents.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sticky top-0 z-10 block h-0' },
})
export class TableOfContents {
  readonly content = input<HTMLElement | undefined>();

  protected readonly headings = signal<readonly Heading[]>([], {
    equal: sameHeadings,
  });
  protected readonly current = signal<HTMLElement | null>(null);
  protected readonly topLevel = computed(() =>
    Math.min(...this.headings().map((heading) => heading.level)),
  );
  protected readonly popoverState = signal<BrnDialogState | null>(null);

  /** Last one jumped to. Near the end it may be unable to reach the top. */
  private chosen: HTMLElement | null = null;
  private lastScrollTop = 0;
  /** Picked in the popover, and waiting for it to close. */
  private pending: Heading | null = null;

  private readonly watchContent = effect((onCleanup) => {
    const content = this.content();
    if (!content) {
      this.headings.set([]);
      return;
    }

    const scan = () => {
      this.headings.set(readHeadings(content));
      this.markCurrent();
    };
    const onScroll = ({ target }: Event) => {
      if (target instanceof Node && target.contains(content)) {
        this.markCurrent();
      }
    };

    const mutations = new MutationObserver(scan);
    mutations.observe(content, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    // Captured, because a scroll does not bubble up from whatever scrolls.
    const options = { capture: true, passive: true };
    document.addEventListener('scroll', onScroll, options);
    untracked(scan);

    onCleanup(() => {
      mutations.disconnect();
      document.removeEventListener('scroll', onScroll, options);
    });
  });

  protected jumpTo(heading: Heading) {
    if (this.popoverState() === 'open') {
      // Closing hands focus back to the button, which cuts a scroll short.
      this.pending = heading;
      this.popoverState.set('closed');
      return;
    }

    this.scrollTo(heading);
  }

  protected onPopoverClosed() {
    if (this.pending) this.scrollTo(this.pending);
    this.pending = null;
  }

  private scrollTo({ element }: Heading) {
    const scroller = scrollParentOf(element);
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.chosen = element;
    this.current.set(element);
    // Not `scrollIntoView`, which also scrolls the app shell around the page.
    scroller.scrollTo({
      top: scroller.scrollTop + offsetWithin(scroller, element) - GAP,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }

  private markCurrent() {
    const headings = untracked(this.headings);
    if (headings.length === 0) return;

    const scroller = scrollParentOf(headings[0].element);
    const { scrollTop, scrollHeight, clientHeight } = scroller;
    // Scrolling back up gives up the choice made on the way down.
    if (scrollTop < this.lastScrollTop) this.chosen = null;
    this.lastScrollTop = scrollTop;

    let heading =
      headings
        .filter(
          ({ element }) => offsetWithin(scroller, element) <= GAP + GAP / 2,
        )
        .at(-1) ?? headings[0];

    // At the end, the last headings can no longer travel up to the top.
    if (scrollTop + clientHeight >= scrollHeight - 1) {
      heading =
        headings.find(({ element }) => element === this.chosen) ??
        (scrollHeight > clientHeight ? headings[headings.length - 1] : heading);
    }

    this.current.set(heading.element);
  }
}

function readHeadings(content: HTMLElement): Heading[] {
  return Array.from(
    content.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'),
    (element) => ({
      element,
      level: Number(element.tagName[1]),
      text: element.textContent.trim(),
    }),
  ).filter((heading) => heading.text !== '');
}

function sameHeadings(a: readonly Heading[], b: readonly Heading[]) {
  return (
    a.length === b.length &&
    a.every(
      (heading, i) =>
        heading.element === b[i].element &&
        heading.level === b[i].level &&
        heading.text === b[i].text,
    )
  );
}

function scrollParentOf(element: HTMLElement): Element {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
  }

  return document.documentElement;
}

/** How far below the top of the scrolling area an element currently is. */
function offsetWithin(scroller: Element, element: HTMLElement) {
  const top =
    scroller === document.documentElement
      ? 0
      : scroller.getBoundingClientRect().top;

  return element.getBoundingClientRect().top - top;
}
