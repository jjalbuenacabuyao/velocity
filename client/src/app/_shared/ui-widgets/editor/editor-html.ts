import { CODE_BLOCK_CLASS, TABLE_CLASS } from './editor-options';

type NormalizeMode = 'editing' | 'output';

export const EMPTY_EDITOR_HTML = '<p><br></p>';

const MENTION = 'bdi[data-mention]';

export function isMention(node: Node): boolean {
  return node instanceof HTMLElement && node.matches(MENTION);
}

// A <bdi>, not a <span>: Chrome's insertHTML drops a span inside a list item.
export function createMention(userId: string, name: string): HTMLElement {
  const mention = document.createElement('bdi');
  mention.className = 'mention';
  mention.dataset['mention'] = userId;
  mention.textContent = `@${name}`;
  return mention;
}

/** Makes each mention one thing to the caret, which can't go inside it. */
function lockMentions(container: HTMLElement): void {
  for (const mention of container.querySelectorAll(MENTION)) {
    mention.setAttribute('contenteditable', 'false');
  }
}

export function createEmptyParagraph(): HTMLParagraphElement {
  const paragraph = document.createElement('p');
  paragraph.appendChild(document.createElement('br'));
  return paragraph;
}

export function isEmptyElement(element: HTMLElement): boolean {
  const hasText = (element.textContent ?? '').trim().length > 0;
  const hasMedia =
    element.querySelector('img, video, iframe, svg, canvas, pre, table') !==
    null;

  return !hasText && !hasMedia;
}

export function isVisuallyBlank(element: HTMLElement): boolean {
  return (
    isEmptyElement(element) &&
    element.querySelector('ul, ol, pre, table') === null
  );
}

export function createTableCell(
  source: HTMLTableCellElement | undefined,
  isHeader: boolean,
): HTMLTableCellElement {
  const cell = document.createElement(isHeader ? 'th' : 'td');
  if (isHeader) {
    cell.setAttribute('scope', 'col');
  }

  if (source) {
    const colspan = source.getAttribute('colspan');
    const rowspan = source.getAttribute('rowspan');
    if (colspan) {
      cell.setAttribute('colspan', colspan);
    }
    if (rowspan) {
      cell.setAttribute('rowspan', rowspan);
    }
    cell.append(...Array.from(source.childNodes));
  }

  seedEmptyCell(cell);
  return cell;
}

/** The value to store for what is in the editor, or `''` when it says nothing. */
export function toStoredHtml(editor: HTMLElement): string {
  if (isEmptyElement(editor)) {
    return '';
  }

  const clone = editor.cloneNode(true) as HTMLDivElement;
  const normalized = normalizeTopLevelNodes(clone, 'output');

  // Blank lines between blocks are spacing and are kept. Ones at the very end
  // are not, and one is added there to type past a table or code block.
  let last = normalized.lastElementChild;
  while (last instanceof HTMLParagraphElement && isEmptyElement(last)) {
    last.remove();
    last = normalized.lastElementChild;
  }

  for (const mention of normalized.querySelectorAll(MENTION)) {
    mention.removeAttribute('contenteditable');
  }

  return `<div class="editor">${normalized.innerHTML}</div>`;
}

export function toEditableHtml(value: string): string {
  const template = document.createElement('template');
  template.innerHTML = value.trim();
  const wrappedEditor = template.content.querySelector('div.editor');
  const editable = document.createElement('div');

  if (wrappedEditor) {
    editable.innerHTML = wrappedEditor.innerHTML;
  } else {
    editable.innerHTML = value;
  }

  const normalized = normalizeTopLevelNodes(editable, 'editing');
  lockMentions(normalized);

  return normalized.innerHTML;
}

/** Repairs, in place, what the browser's own editing leaves behind. */
export function normalizeWhileTyping(editor: HTMLElement): void {
  normalizeChecklists(editor);
  normalizeTablesInPlace(editor);
  lockMentions(editor);
  if (needsTrailingEscapeBlock(editor)) {
    editor.appendChild(createEmptyParagraph());
  }
}

function normalizeChecklists(editor: HTMLElement): void {
  for (const list of Array.from(editor.querySelectorAll('ul.task-list'))) {
    for (const item of Array.from(list.querySelectorAll('li'))) {
      item.classList.add('task-item');
      if (!item.hasAttribute('data-checked') || isEmptyElement(item)) {
        item.setAttribute('data-checked', 'false');
      }
    }
  }
}

function normalizeTablesInPlace(editor: HTMLElement): void {
  for (const table of Array.from(
    editor.querySelectorAll<HTMLTableElement>(':scope > table'),
  )) {
    table.classList.add(TABLE_CLASS);
    table.removeAttribute('style');
    table.removeAttribute('width');
    table.removeAttribute('border');
    table.removeAttribute('cellpadding');
    table.removeAttribute('cellspacing');
    unwrapNestedTables(table);

    const rows = Array.from(table.querySelectorAll('tr'));
    const columns = rows.reduce(
      (widest, row) => Math.max(widest, getRowCells(row).length),
      0,
    );

    for (const row of rows) {
      const cells = getRowCells(row);
      for (const cell of cells) {
        cell.removeAttribute('style');
        cell.removeAttribute('width');
        seedEmptyCell(cell);
      }

      for (let column = cells.length; column < columns; column++) {
        const filler = document.createElement(
          cells[0]?.tagName === 'TH' ? 'th' : 'td',
        );
        filler.appendChild(document.createElement('br'));
        row.appendChild(filler);
      }
    }
  }
}

function normalizeTopLevelNodes(
  source: HTMLElement,
  mode: NormalizeMode,
): HTMLDivElement {
  const normalized = document.createElement('div');
  let paragraph = document.createElement('p');
  let hasParagraphContent = false;

  const getParagraph = () => {
    hasParagraphContent = true;
    return paragraph;
  };

  const flushParagraph = () => {
    if (!hasParagraphContent) {
      return;
    }

    if (!isEmptyElement(paragraph)) {
      normalized.appendChild(paragraph);
    }

    paragraph = document.createElement('p');
    hasParagraphContent = false;
  };

  for (const node of Array.from(source.childNodes)) {
    if (isIgnorableNode(node)) {
      continue;
    }

    if (
      node.nodeType === Node.TEXT_NODE &&
      (node.textContent ?? '').trim().length === 0
    ) {
      if (hasParagraphContent) {
        paragraph.appendChild(node);
      }
      continue;
    }

    if (node instanceof HTMLElement && isBlockElement(node)) {
      flushParagraph();
      appendNormalizedBlock(normalized, node, mode);
      continue;
    }

    if (node instanceof HTMLDivElement) {
      flushParagraph();
      // `<div><br></div>` is how a pasted or browser-made blank line looks.
      const isBlankLine = node.innerHTML === '<br>';
      if (isBlankLine || (mode === 'editing' && isEmptyElement(node))) {
        normalized.appendChild(createEmptyParagraph());
        continue;
      }

      const nested = normalizeTopLevelNodes(node, mode);
      normalized.append(...Array.from(nested.childNodes));
      continue;
    }

    getParagraph().appendChild(node);
  }

  flushParagraph();

  if (mode === 'editing' && normalized.childNodes.length === 0) {
    normalized.appendChild(createEmptyParagraph());
  }

  if (mode === 'editing' && needsTrailingEscapeBlock(normalized)) {
    normalized.appendChild(createEmptyParagraph());
  }

  return normalized;
}

function needsTrailingEscapeBlock(container: HTMLElement): boolean {
  const last = container.lastElementChild;
  return !!last && /^(TABLE|PRE)$/.test(last.tagName);
}

function appendNormalizedBlock(
  parent: HTMLElement,
  block: HTMLElement,
  mode: NormalizeMode,
): void {
  if (block instanceof HTMLPreElement) {
    normalizeCodeBlock(block, mode);
    parent.appendChild(block);
    return;
  }

  if (block instanceof HTMLTableElement) {
    if (normalizeTable(block, mode)) {
      parent.appendChild(block);
    }
    return;
  }

  if (block instanceof HTMLUListElement || block instanceof HTMLOListElement) {
    if (mode === 'output') {
      removeEmptyListItems(block);
    }

    if (block.querySelector('li')) {
      parent.appendChild(block);
    }
    return;
  }

  if (hasBlockChildren(block)) {
    flattenMixedBlock(parent, block, mode);
    return;
  }

  if (!isEmptyElement(block)) {
    parent.appendChild(block);
    return;
  }

  if (mode === 'editing' || block instanceof HTMLParagraphElement) {
    parent.appendChild(createEmptyParagraph());
  }
}

function hasBlockChildren(block: HTMLElement): boolean {
  return Array.from(block.children).some(
    (child) =>
      child instanceof HTMLElement &&
      (isBlockElement(child) || child instanceof HTMLDivElement),
  );
}

function flattenMixedBlock(
  parent: HTMLElement,
  block: HTMLElement,
  mode: NormalizeMode,
): void {
  const tag = block.tagName.toLowerCase();
  let run = document.createElement(tag);

  const flushRun = () => {
    if (!isEmptyElement(run)) {
      parent.appendChild(run);
    }
    run = document.createElement(tag);
  };

  for (const child of Array.from(block.childNodes)) {
    if (child instanceof HTMLDivElement) {
      flushRun();
      const nested = normalizeTopLevelNodes(child, mode);
      parent.append(...Array.from(nested.childNodes));
      continue;
    }
    if (child instanceof HTMLElement && isBlockElement(child)) {
      flushRun();
      appendNormalizedBlock(parent, child, mode);
      continue;
    }
    run.appendChild(child);
  }

  flushRun();
}

function removeEmptyListItems(list: HTMLUListElement | HTMLOListElement): void {
  for (const item of Array.from(list.querySelectorAll('li'))) {
    if (isEmptyElement(item)) {
      item.remove();
    }
  }
}

function isBlockElement(element: HTMLElement): boolean {
  return /^(P|H1|H2|H3|H4|UL|OL|PRE|TABLE)$/.test(element.tagName);
}

function isIgnorableNode(node: Node): boolean {
  return (
    node instanceof HTMLBRElement && !node.nextSibling && !node.previousSibling
  );
}

function normalizeCodeBlock(pre: HTMLPreElement, mode: NormalizeMode): void {
  pre.className = CODE_BLOCK_CLASS;
  pre.removeAttribute('style');

  const text = (pre.textContent ?? '').replace(/\n+$/, '');
  const code = document.createElement('code');
  code.appendChild(
    document.createTextNode(mode === 'editing' ? `${text}\n` : text),
  );
  pre.replaceChildren(code);
}

function normalizeTable(table: HTMLTableElement, mode: NormalizeMode): boolean {
  unwrapNestedTables(table);

  const rows = Array.from(table.querySelectorAll('tr'));
  if (rows.length === 0) {
    return false;
  }

  const grid = rows.map(getRowCells);
  const columns = grid.reduce((widest, cells) => {
    return Math.max(widest, cells.length);
  }, 0);

  if (columns === 0) {
    return false;
  }

  if (mode === 'output' && (table.textContent ?? '').trim().length === 0) {
    return false;
  }

  const head = document.createElement('thead');
  const body = document.createElement('tbody');

  grid.forEach((cells, index) => {
    const isHeader = index === 0;
    const row = document.createElement('tr');

    for (let column = 0; column < columns; column++) {
      row.appendChild(createTableCell(cells[column], isHeader));
    }

    (isHeader ? head : body).appendChild(row);
  });

  for (const attribute of Array.from(table.attributes)) {
    table.removeAttribute(attribute.name);
  }
  table.className = TABLE_CLASS;
  table.replaceChildren(head, body);
  return true;
}

function getRowCells(row: HTMLTableRowElement): HTMLTableCellElement[] {
  return Array.from(row.children).filter(
    (cell): cell is HTMLTableCellElement =>
      cell instanceof HTMLTableCellElement,
  );
}

function unwrapNestedTables(table: HTMLTableElement): void {
  for (const nested of Array.from(table.querySelectorAll('table'))) {
    nested.replaceWith(document.createTextNode(nested.textContent ?? ''));
  }
}

function seedEmptyCell(cell: HTMLTableCellElement): void {
  if (cell.childNodes.length === 0) {
    cell.appendChild(document.createElement('br'));
  }
}
