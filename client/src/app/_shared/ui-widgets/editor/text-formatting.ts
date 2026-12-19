import { isEmptyElement } from './editor-html';
import { BlockType } from './editor-options';
import { EditorSelection } from './editor-selection';

export function toggleInlineCode(selection: EditorSelection): void {
  const existing = selection.inlineCode();
  if (existing) {
    unwrapInline(selection, existing);
    return;
  }

  const current = window.getSelection();
  if (!current || current.rangeCount === 0 || current.isCollapsed) {
    return;
  }

  const range = current.getRangeAt(0);
  const code = document.createElement('code');
  try {
    range.surroundContents(code);
  } catch {
    code.appendChild(range.extractContents());
    range.insertNode(code);
  }

  // A nested <code> would round-trip as a double-wrapped span.
  for (const nested of Array.from(code.querySelectorAll('code'))) {
    nested.replaceWith(...Array.from(nested.childNodes));
  }

  selection.selectNodeContents(code);
}

/**
 * Gives only the selected part of a block the new type, splitting the block
 * around it. False when the whole block should change instead.
 */
export function splitBlockType(
  selection: EditorSelection,
  type: BlockType,
): boolean {
  const current = window.getSelection();
  if (!current || current.rangeCount === 0 || current.isCollapsed) {
    return false;
  }

  const range = current.getRangeAt(0);
  const startBlock = selection.blockAncestor(range.startContainer);
  const endBlock = selection.blockAncestor(range.endContainer);

  if (
    !startBlock ||
    !endBlock ||
    startBlock !== endBlock ||
    startBlock.tagName === 'LI' ||
    startBlock.tagName === 'PRE' ||
    startBlock.tagName === 'TD' ||
    startBlock.tagName === 'TH'
  ) {
    return false;
  }

  if (coversWholeBlock(range, startBlock)) {
    return false;
  }

  const parent = startBlock.parentNode;
  if (!parent) {
    return false;
  }

  const beforeRange = document.createRange();
  beforeRange.selectNodeContents(startBlock);
  beforeRange.setEnd(range.startContainer, range.startOffset);

  const afterRange = document.createRange();
  afterRange.selectNodeContents(startBlock);
  afterRange.setStart(range.endContainer, range.endOffset);

  const beforeFragment = beforeRange.cloneContents();
  const selectedFragment = range.cloneContents();
  const afterFragment = afterRange.cloneContents();
  const originalType = startBlock.tagName.toLowerCase() as BlockType;

  insertBlock(parent, startBlock, originalType, beforeFragment);
  const selectedBlock = insertBlock(parent, startBlock, type, selectedFragment);
  insertBlock(parent, startBlock, originalType, afterFragment);
  startBlock.remove();

  selection.selectNodeContents(selectedBlock);
  return true;
}

function unwrapInline(selection: EditorSelection, element: HTMLElement): void {
  const children = Array.from(element.childNodes);
  const first = children[0];
  const last = children[children.length - 1];

  if (!first || !last) {
    element.remove();
    return;
  }

  element.replaceWith(...children);

  const range = document.createRange();
  range.setStartBefore(first);
  range.setEndAfter(last);
  selection.apply(range);
}

function coversWholeBlock(range: Range, block: HTMLElement): boolean {
  const blockRange = document.createRange();
  blockRange.selectNodeContents(block);

  return (
    range.compareBoundaryPoints(Range.START_TO_START, blockRange) <= 0 &&
    range.compareBoundaryPoints(Range.END_TO_END, blockRange) >= 0
  );
}

function insertBlock(
  parent: Node,
  referenceNode: Node,
  type: BlockType,
  fragment: DocumentFragment,
): HTMLElement {
  const block = document.createElement(type);
  block.appendChild(fragment);

  if (!isEmptyElement(block)) {
    parent.insertBefore(block, referenceNode);
  }

  return block;
}
