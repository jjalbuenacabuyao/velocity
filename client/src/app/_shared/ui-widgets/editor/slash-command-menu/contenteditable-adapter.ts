import type { TextEditorAdapter, TextRange } from '@ui-sdk/web/trigger-menu';

const BLOCK_TAGS = new Set([
  'BLOCKQUOTE',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'P',
  'PRE',
  'TD',
  'TH',
]);

type Point = { node: Node; offset: number };
type TextRun = { node: Text; start: number };

/**
 * Flattens the editable DOM into the plain text the menu matches against, with
 * blocks and line breaks reading as "\n", and reports where `point` falls in it.
 */
function flatten(root: HTMLElement, point?: Point) {
  const runs: TextRun[] = [];
  let text = '';
  let position: number | null = null;
  let hasBlock = false;

  const mark = (node: Node, offset: number) => {
    if (point?.node === node && point.offset === offset) {
      position = text.length;
    }
  };

  const visit = (node: Node) => {
    if (node instanceof Text) {
      if (point?.node === node) position = text.length + point.offset;
      runs.push({ node, start: text.length });
      text += node.data;
      return;
    }

    if (!(node instanceof HTMLElement)) return;

    if (node.tagName === 'BR') {
      // A trailing <br> only holds an empty line open; it is not a character.
      if (node.nextSibling) text += '\n';
      return;
    }

    if (node !== root && BLOCK_TAGS.has(node.tagName)) {
      if (hasBlock) text += '\n';
      hasBlock = true;
    }

    node.childNodes.forEach((child, index) => {
      mark(node, index);
      visit(child);
    });
    mark(node, node.childNodes.length);
  };

  visit(root);

  return { text, runs, position: position as number | null };
}

/** `edge` picks which side wins where two text nodes meet. */
function pointAt(
  runs: readonly TextRun[],
  offset: number,
  edge: 'start' | 'end',
): Point | null {
  const run =
    runs.find(({ node, start }) =>
      edge === 'start'
        ? offset >= start && offset < start + node.length
        : offset > start && offset <= start + node.length,
    ) ??
    runs.find(
      ({ node, start }) => offset >= start && offset <= start + node.length,
    );

  return run ? { node: run.node, offset: offset - run.start } : null;
}

/** The DOM range behind a pair of the adapter's text offsets. */
export function toDomRange(
  element: HTMLElement,
  { start, end }: TextRange,
): Range | null {
  const { runs } = flatten(element);
  const from = pointAt(runs, start, 'start');
  const to = start === end ? from : pointAt(runs, end, 'end');
  if (!from || !to) return null;

  const range = element.ownerDocument.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  return range;
}

/** The single edit that turns `before` into `after` and ends at the caret. */
function diff(before: string, after: string, caret: number) {
  const shortest = Math.min(before.length, after.length);

  let suffix = 0;
  while (
    suffix < Math.min(shortest, after.length - caret) &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) {
    suffix++;
  }

  let prefix = 0;
  while (prefix < shortest - suffix && before[prefix] === after[prefix]) {
    prefix++;
  }

  return {
    range: { start: prefix, end: before.length - suffix },
    inserted: after.slice(prefix, after.length - suffix),
  };
}

/** Lets ui-sdk's TriggerMenu read and write a contenteditable element. */
export function contenteditableAdapter(
  element: HTMLElement,
): TextEditorAdapter {
  const doc = element.ownerDocument;
  let composing = false;

  const domSelection = () => {
    const selection = doc.getSelection();
    if (!selection || selection.rangeCount === 0) return null;

    const range = selection.getRangeAt(0);
    return element.contains(range.commonAncestorContainer) ? range : null;
  };

  const offsetOf = (node: Node, offset: number) =>
    flatten(element, { node, offset }).position;

  const selection = (): TextRange | null => {
    const range = domSelection();
    if (!range || doc.activeElement !== element) return null;

    const start = offsetOf(range.startContainer, range.startOffset);
    const end = offsetOf(range.endContainer, range.endOffset);
    return start === null || end === null ? null : { start, end };
  };

  const inCodeBlock = () => {
    const node = domSelection()?.startContainer;
    const parent = node instanceof Element ? node : node?.parentElement;
    return !!parent?.closest('pre');
  };

  return {
    element,
    selection,
    composing: () => composing,

    textBefore(length) {
      const caret = selection();
      // Inside a code block a slash is just a slash.
      if (!caret || inCodeBlock()) return null;

      const offset = Math.max(0, caret.start - length);
      return {
        text: flatten(element).text.slice(offset, caret.start),
        offset,
      };
    },

    rectAt(offset) {
      const range =
        toDomRange(element, { start: offset, end: offset + 1 }) ??
        toDomRange(element, { start: offset, end: offset });
      if (!range) return null;

      const { x, y, width, height } = range.getBoundingClientRect();
      return { x, y, width, height };
    },

    replace(range, content) {
      const text = typeof content === 'string' ? content : content.label;
      const target = toDomRange(element, range);
      element.focus();

      if (target) {
        const current = doc.getSelection();
        current?.removeAllRanges();
        current?.addRange(target);
      }

      // execCommand is the one way to edit here that keeps native undo.
      doc.execCommand(text ? 'insertText' : 'delete', false, text);
    },

    subscribe(listener) {
      let before = flatten(element).text;

      const onBeforeInput = () => {
        before = flatten(element).text;
      };

      const onInput = (event: Event) => {
        const range = domSelection();
        const { text, position } = flatten(
          element,
          range
            ? { node: range.endContainer, offset: range.endOffset }
            : undefined,
        );
        const change = diff(before, text, position ?? text.length);
        before = text;
        listener({ type: 'input', ...change, user: event.isTrusted });
      };

      const onSelectionChange = () => {
        if (!domSelection()) return;

        before = flatten(element).text;
        listener({ type: 'selection' });
      };

      const onCompositionStart = () => {
        composing = true;
        listener({ type: 'compositionstart' });
      };

      const onCompositionEnd = () => {
        composing = false;
        listener({ type: 'compositionend' });
      };

      // Capture, so the text is read before the editor tidies up its markup.
      element.addEventListener('beforeinput', onBeforeInput, true);
      element.addEventListener('input', onInput, true);
      element.addEventListener('compositionstart', onCompositionStart);
      element.addEventListener('compositionend', onCompositionEnd);
      doc.addEventListener('selectionchange', onSelectionChange);

      return () => {
        element.removeEventListener('beforeinput', onBeforeInput, true);
        element.removeEventListener('input', onInput, true);
        element.removeEventListener('compositionstart', onCompositionStart);
        element.removeEventListener('compositionend', onCompositionEnd);
        doc.removeEventListener('selectionchange', onSelectionChange);
      };
    },
  };
}
