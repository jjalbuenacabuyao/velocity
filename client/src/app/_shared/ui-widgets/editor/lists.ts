import { isEmptyElement } from './editor-html';
import { ListType } from './editor-options';
import { EditorSelection } from './editor-selection';

const TASK_GUTTER_WIDTH = 26;

export function listTypeOf(
  list: HTMLUListElement | HTMLOListElement,
): ListType {
  if (list instanceof HTMLOListElement) {
    return 'ol';
  }
  return list.classList.contains('task-list') ? 'checklist' : 'ul';
}

/** Makes a list of the selection, changes its kind, or turns it back to text. */
export function toggleList(selection: EditorSelection, type: ListType): void {
  const block = selection.currentBlock();
  const list = selection.closestList(block);

  if (!list) {
    createList(selection, type);
  } else if (listTypeOf(list) === type) {
    unwrapList(selection, list, block);
  } else {
    convertList(selection, list, type);
  }
}

/** Ticks or unticks a task when its box is pressed; false for anything else. */
export function toggleTaskAt(event: MouseEvent): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const item = target.closest('li.task-item');
  if (!item) {
    return false;
  }

  const rect = item.getBoundingClientRect();
  if (event.clientX - rect.left > TASK_GUTTER_WIDTH) {
    return false;
  }

  event.preventDefault();
  const checked = item.getAttribute('data-checked') === 'true';
  item.setAttribute('data-checked', String(!checked));
  return true;
}

function createList(selection: EditorSelection, type: ListType): void {
  const blocks = selection.selectedBlocks();
  const first = blocks[0];
  const parent = first?.parentNode;
  if (!first || !parent) {
    return;
  }

  const captured = selection.capture();
  const list = document.createElement(type === 'ol' ? 'ol' : 'ul');
  parent.insertBefore(list, first);

  let firstItem: HTMLLIElement | null = null;
  for (const block of blocks) {
    const item = document.createElement('li');
    item.append(...Array.from(block.childNodes));
    if (isEmptyElement(item) && !item.querySelector('br')) {
      item.appendChild(document.createElement('br'));
    }
    list.appendChild(item);
    block.remove();
    firstItem ??= item;
  }

  if (type === 'checklist' && list instanceof HTMLUListElement) {
    markChecklist(list);
  }

  selection.restoreSnapshot(captured, firstItem);
}

function unwrapList(
  selection: EditorSelection,
  list: HTMLUListElement | HTMLOListElement,
  caretBlock: HTMLElement | null,
): void {
  const parent = list.parentNode;
  if (!parent) {
    return;
  }

  const captured = selection.capture();
  const caretItem = caretBlock?.closest('li');
  let caretParagraph: HTMLParagraphElement | null = null;
  let firstParagraph: HTMLParagraphElement | null = null;

  for (const item of Array.from(list.children)) {
    const paragraph = document.createElement('p');
    const nestedLists: Element[] = [];

    for (const child of Array.from(item.childNodes)) {
      if (
        child instanceof HTMLUListElement ||
        child instanceof HTMLOListElement
      ) {
        nestedLists.push(child);
      } else {
        paragraph.appendChild(child);
      }
    }

    if (isEmptyElement(paragraph) && !paragraph.querySelector('br')) {
      paragraph.appendChild(document.createElement('br'));
    }

    parent.insertBefore(paragraph, list);
    for (const nested of nestedLists) {
      parent.insertBefore(nested, list);
    }

    firstParagraph ??= paragraph;
    if (item === caretItem) {
      caretParagraph = paragraph;
    }
  }

  list.remove();
  selection.restoreSnapshot(captured, caretParagraph ?? firstParagraph);
}

function convertList(
  selection: EditorSelection,
  list: HTMLUListElement | HTMLOListElement,
  type: ListType,
): void {
  const captured = selection.capture();
  const targetTag = type === 'ol' ? 'ol' : 'ul';
  let target = list;

  if (list.tagName.toLowerCase() !== targetTag) {
    const replacement = document.createElement(targetTag) as
      HTMLUListElement | HTMLOListElement;
    replacement.append(...Array.from(list.childNodes));
    list.replaceWith(replacement);
    target = replacement;
  }

  if (type === 'checklist' && target instanceof HTMLUListElement) {
    markChecklist(target);
  } else {
    stripChecklistMarkup(target);
  }

  selection.restoreSnapshot(captured, target.querySelector('li'));
}

function markChecklist(list: HTMLUListElement): void {
  list.classList.add('task-list');
  for (const item of Array.from(list.querySelectorAll('li'))) {
    item.classList.add('task-item');
    if (!item.hasAttribute('data-checked')) {
      item.setAttribute('data-checked', 'false');
    }
  }
}

function stripChecklistMarkup(list: Element): void {
  list.classList.remove('task-list');
  if (list.className.length === 0) {
    list.removeAttribute('class');
  }

  for (const item of Array.from(list.querySelectorAll('li.task-item'))) {
    item.classList.remove('task-item');
    if (item.className.length === 0) {
      item.removeAttribute('class');
    }
    item.removeAttribute('data-checked');
  }
}
