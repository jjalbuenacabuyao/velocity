import { createEmptyParagraph, isEmptyElement } from './editor-html';
import { BlockType, CODE_BLOCK_CLASS } from './editor-options';
import { EditorSelection } from './editor-selection';

const CODE_INDENT = '  ';

/** The `<code>` of a code block, restored if the browser has unwrapped it. */
export function codeElement(pre: HTMLElement): HTMLElement {
  const code = pre.querySelector('code');
  if (code) {
    return code;
  }

  const restored = document.createElement('code');
  restored.appendChild(document.createTextNode(pre.textContent ?? ''));
  pre.replaceChildren(restored);
  return restored;
}

export class CodeBlocks {
  constructor(
    private readonly editor: () => HTMLElement,
    private readonly selection: EditorSelection,
    private readonly edited: () => void,
  ) {}

  /**
   * Code blocks own their own keyboard model: newlines instead of new blocks,
   * literal tabs, and explicit ways out so the caret can never get stuck.
   * Returns true when the event was consumed.
   */
  handleKeydown(event: KeyboardEvent, pre: HTMLElement): boolean {
    const code = codeElement(pre);
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return false;
    }

    const range = selection.getRangeAt(0);
    const text = code.textContent ?? '';
    const start = this.offsetIn(code, range.startContainer, range.startOffset);
    const end = this.offsetIn(code, range.endContainer, range.endOffset);
    // The block always carries one trailing newline so the last line renders;
    // it is not part of what the user typed.
    const typed = text.replace(/\n$/, '');

    if (event.key === 'Enter') {
      event.preventDefault();

      const atEnd = start === end && start >= typed.length;
      if (event.metaKey || event.ctrlKey || (atEnd && typed.endsWith('\n'))) {
        this.exit(pre, typed.replace(/\n+$/, ''));
        return true;
      }

      this.write(
        code,
        text.slice(0, start) + '\n' + text.slice(end),
        start + 1,
      );
      this.edited();
      return true;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      if (event.shiftKey) {
        this.outdentLine(code, text, start);
      } else {
        this.write(
          code,
          text.slice(0, start) + CODE_INDENT + text.slice(end),
          start + CODE_INDENT.length,
        );
      }
      this.edited();
      return true;
    }

    if (event.key === 'Backspace' && start === end && start === 0) {
      event.preventDefault();
      if (typed.length === 0) {
        this.replaceWithParagraph(pre);
      } else {
        this.toTextBlocks(pre, 'p');
      }
      this.edited();
      return true;
    }

    if (
      event.key === 'ArrowDown' &&
      start === end &&
      start >= typed.length &&
      pre === this.editor().lastElementChild
    ) {
      event.preventDefault();
      this.exit(pre, typed);
      this.edited();
      return true;
    }

    if (
      event.key === 'ArrowUp' &&
      start === end &&
      start === 0 &&
      pre === this.editor().firstElementChild
    ) {
      event.preventDefault();
      const paragraph = createEmptyParagraph();
      pre.before(paragraph);
      this.selection.placeCaretIn(paragraph);
      this.edited();
      return true;
    }

    return false;
  }

  /** Pastes into a code block as plain text; elsewhere the browser does it. */
  handlePaste(event: ClipboardEvent): void {
    const pre = this.selection.codeBlockAncestor();
    const code = pre ? codeElement(pre) : null;
    const selection = window.getSelection();
    if (!code || !selection || selection.rangeCount === 0) {
      return;
    }

    event.preventDefault();
    const pasted = event.clipboardData?.getData('text/plain') ?? '';
    const range = selection.getRangeAt(0);
    const text = code.textContent ?? '';
    const start = this.offsetIn(code, range.startContainer, range.startOffset);
    const end = this.offsetIn(code, range.endContainer, range.endOffset);

    this.write(
      code,
      text.slice(0, start) + pasted + text.slice(end),
      start + pasted.length,
    );
    this.edited();
  }

  wrapSelection(): void {
    const blocks = this.selection.selectedBlocks();
    const first = blocks[0];
    const parent = first?.parentNode;
    if (!first || !parent || first.closest('li')) {
      return;
    }

    const text = blocks
      .map((block) => block.textContent ?? '')
      .join('\n')
      .replace(/\n+$/, '');

    const pre = document.createElement('pre');
    pre.className = CODE_BLOCK_CLASS;
    const code = document.createElement('code');
    pre.appendChild(code);

    parent.insertBefore(pre, first);
    for (const block of blocks) {
      block.remove();
    }

    this.write(code, text, text.length);
  }

  toTextBlocks(pre: HTMLElement, type: BlockType): void {
    const parent = pre.parentNode;
    if (!parent) {
      return;
    }

    const tag = type === 'pre' ? 'p' : type;
    const text = (codeElement(pre).textContent ?? '').replace(/\n$/, '');
    const lines = text.length > 0 ? text.split('\n') : [''];

    let firstBlock: HTMLElement | null = null;
    for (const line of lines) {
      const block = document.createElement(tag);
      if (line.length === 0) {
        block.appendChild(document.createElement('br'));
      } else {
        block.appendChild(document.createTextNode(line));
      }
      parent.insertBefore(block, pre);
      firstBlock ??= block;
    }

    pre.remove();
    if (firstBlock) {
      this.selection.placeCaretIn(firstBlock);
    }
  }

  private exit(pre: HTMLElement, text: string): void {
    if (text.length === 0) {
      this.replaceWithParagraph(pre);
      return;
    }

    codeElement(pre).replaceChildren(document.createTextNode(`${text}\n`));

    const next = pre.nextElementSibling;
    if (next instanceof HTMLParagraphElement && isEmptyElement(next)) {
      this.selection.placeCaretIn(next);
      return;
    }

    const paragraph = createEmptyParagraph();
    pre.after(paragraph);
    this.selection.placeCaretIn(paragraph);
  }

  private replaceWithParagraph(pre: HTMLElement): void {
    const paragraph = createEmptyParagraph();
    pre.replaceWith(paragraph);
    this.selection.placeCaretIn(paragraph);
  }

  private offsetIn(code: Element, container: Node, offset: number): number {
    const fallback = (code.textContent ?? '').length;
    if (container !== code && !code.contains(container)) {
      return fallback;
    }

    const measure = document.createRange();
    measure.selectNodeContents(code);
    try {
      measure.setEnd(container, offset);
    } catch {
      return fallback;
    }

    return measure.toString().length;
  }

  /**
   * Rewrites the whole code block as a single text node and places the caret at
   * `caret`. Collapsing to one node keeps offsets trivially predictable, and the
   * trailing newline guarantees an empty last line still renders a caret.
   */
  private write(code: Element, text: string, caret: number): void {
    const guarded = text.endsWith('\n') ? text : `${text}\n`;
    const node = document.createTextNode(guarded);
    code.replaceChildren(node);

    const range = document.createRange();
    range.setStart(node, Math.min(Math.max(caret, 0), guarded.length));
    range.collapse(true);
    this.selection.apply(range);
  }

  private outdentLine(code: Element, text: string, caret: number): void {
    const lineStart = caret === 0 ? 0 : text.lastIndexOf('\n', caret - 1) + 1;
    const line = text.slice(lineStart);
    const removed = line.startsWith(CODE_INDENT)
      ? CODE_INDENT.length
      : line.startsWith(' ')
        ? 1
        : 0;

    if (removed === 0) {
      return;
    }

    this.write(
      code,
      text.slice(0, lineStart) + text.slice(lineStart + removed),
      Math.max(caret - removed, lineStart),
    );
  }
}
