type SelectionPoint = { container: Node; offset: number };
export type SelectionSnapshot = { start: SelectionPoint; end: SelectionPoint };

const TEXT_BLOCK = /^(P|H1|H2|H3|H4|LI|PRE|TD|TH)$/;

/**
 * The caret inside one editable element: where it is, what it sits in, and the
 * last range it had there, so that it can be given back after focus moves away.
 */
export class EditorSelection {
  private saved: Range | null = null;

  constructor(private readonly editor: () => HTMLElement) {}

  save(): void {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return;
    }

    const range = selection.getRangeAt(0);
    if (!this.editor().contains(range.commonAncestorContainer)) {
      return;
    }

    this.saved = range.cloneRange();
  }

  restore(): void {
    if (!this.saved) {
      return;
    }

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(this.saved);
  }

  apply(range: Range): void {
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    this.saved = range.cloneRange();
  }

  placeCaretIn(node: Node): void {
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(true);
    this.apply(range);
  }

  selectNodeContents(node: Node): void {
    const range = document.createRange();
    range.selectNodeContents(node);
    this.apply(range);
  }

  /** Remembers the ends of the selection by node, to survive moving nodes. */
  capture(): SelectionSnapshot | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    const range = selection.getRangeAt(0);
    return {
      start: { container: range.startContainer, offset: range.startOffset },
      end: { container: range.endContainer, offset: range.endOffset },
    };
  }

  restoreSnapshot(
    snapshot: SelectionSnapshot | null,
    fallbackBlock: HTMLElement | null,
  ): void {
    const start = snapshot && this.toValidPoint(snapshot.start);
    const end = snapshot && this.toValidPoint(snapshot.end);
    const range = document.createRange();

    if (start) {
      range.setStart(start.container, start.offset);
      if (end) {
        range.setEnd(end.container, end.offset);
      } else {
        range.collapse(true);
      }
    } else if (fallbackBlock && this.editor().contains(fallbackBlock)) {
      range.selectNodeContents(fallbackBlock);
      range.collapse(true);
    } else {
      return;
    }

    this.apply(range);
  }

  isInside(selection: Selection): boolean {
    const editor = this.editor();
    return (
      !!selection.anchorNode &&
      !!selection.focusNode &&
      editor.contains(selection.anchorNode) &&
      editor.contains(selection.focusNode)
    );
  }

  /** The paragraph, heading, list item, code block or cell around `node`. */
  blockAncestor(node: Node): HTMLElement | null {
    let current: Node | null = node;
    while (current && current !== this.editor()) {
      if (current instanceof HTMLElement && TEXT_BLOCK.test(current.tagName)) {
        return current;
      }
      current = current.parentNode;
    }

    return null;
  }

  currentBlock(): HTMLElement | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    return this.blockAncestor(selection.getRangeAt(0).startContainer);
  }

  /** The blocks the selection runs across, from its first one. */
  selectedBlocks(): HTMLElement[] {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return [];
    }

    const range = selection.getRangeAt(0);
    const start = this.blockAncestor(range.startContainer);
    if (!start) {
      return [];
    }
    if (range.collapsed) {
      return [start];
    }

    const end = this.blockAncestor(range.endContainer);
    const blocks: HTMLElement[] = [start];
    if (!end || end === start) {
      return blocks;
    }

    let sibling = start.nextElementSibling;
    while (sibling) {
      if (
        sibling instanceof HTMLElement &&
        /^(P|H1|H2|H3|H4)$/.test(sibling.tagName)
      ) {
        blocks.push(sibling);
      }
      if (sibling === end || sibling.contains(end)) {
        break;
      }
      sibling = sibling.nextElementSibling;
    }

    return blocks;
  }

  cellAncestor(node?: Node): HTMLTableCellElement | null {
    const cell = this.closestElement('td, th', node);
    return cell instanceof HTMLTableCellElement ? cell : null;
  }

  codeBlockAncestor(node?: Node): HTMLElement | null {
    return this.closestElement('pre', node);
  }

  closestList(
    block: HTMLElement | null,
  ): HTMLUListElement | HTMLOListElement | null {
    const list = block?.closest('ul, ol');
    if (
      (list instanceof HTMLUListElement || list instanceof HTMLOListElement) &&
      this.editor().contains(list)
    ) {
      return list;
    }
    return null;
  }

  closestLink(): HTMLAnchorElement | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    return this.anchorElement()?.closest('a') ?? null;
  }

  /** The inline code mark around the caret, which a code block's is not. */
  inlineCode(): HTMLElement | null {
    const code = this.anchorElement()?.closest('code') ?? null;
    if (!code || code.closest('pre')) {
      return null;
    }

    return this.editor().contains(code) ? (code as HTMLElement) : null;
  }

  nodePath(node: Node): number[] | null {
    const editor = this.editor();
    if (!editor.contains(node)) {
      return null;
    }

    const path: number[] = [];
    let current: Node | null = node;
    while (current && current !== editor) {
      const parent: Node | null = current.parentNode;
      if (!parent) {
        return null;
      }
      path.unshift(Array.prototype.indexOf.call(parent.childNodes, current));
      current = parent;
    }

    return path;
  }

  nodeAt(path: readonly number[]): Node | null {
    let node: Node | null = this.editor();
    for (const index of path) {
      node = node?.childNodes[index] ?? null;
      if (!node) {
        return null;
      }
    }
    return node;
  }

  private anchorElement(node?: Node): HTMLElement | null {
    const start = node ?? window.getSelection()?.anchorNode ?? null;
    if (!start) {
      return null;
    }

    return start instanceof HTMLElement ? start : (start.parentElement ?? null);
  }

  private closestElement(selector: string, node?: Node): HTMLElement | null {
    const match =
      this.anchorElement(node)?.closest<HTMLElement>(selector) ?? null;
    return match && this.editor().contains(match) ? match : null;
  }

  private toValidPoint(point: SelectionPoint): SelectionPoint | null {
    if (
      !point.container.isConnected ||
      !this.editor().contains(point.container)
    ) {
      return null;
    }

    const max =
      point.container.nodeType === Node.TEXT_NODE
        ? (point.container.textContent ?? '').length
        : point.container.childNodes.length;
    return { container: point.container, offset: Math.min(point.offset, max) };
  }
}
