import { signal } from '@angular/core';
import {
  createEmptyParagraph,
  createTableCell,
  isEmptyElement,
} from './editor-html';
import { Position, TABLE_CLASS } from './editor-options';
import { EditorSelection } from './editor-selection';
import { clampTableSize } from './table-size-picker';

export type TableAction = {
  label: string;
  icon: string;
  destructive: boolean;
  apply: () => void;
};

type TableControlPositions = {
  addRow: Position;
  addColumn: Position;
  menu: Position;
};

/**
 * Editing inside tables, and the controls drawn over whichever table is hovered
 * or holds the caret.
 */
export class EditorTables {
  readonly controls = signal<TableControlPositions | null>(null);
  readonly menuOpen = signal(false);

  readonly actions: readonly TableAction[] = [
    {
      label: 'Insert row above',
      icon: 'lucideArrowUp',
      destructive: false,
      apply: () => this.insertRow('before'),
    },
    {
      label: 'Insert row below',
      icon: 'lucideArrowDown',
      destructive: false,
      apply: () => this.insertRow('after'),
    },
    {
      label: 'Insert column left',
      icon: 'lucideArrowLeft',
      destructive: false,
      apply: () => this.insertColumn('before'),
    },
    {
      label: 'Insert column right',
      icon: 'lucideArrowRight',
      destructive: false,
      apply: () => this.insertColumn('after'),
    },
    {
      label: 'Delete row',
      icon: 'lucideTrash2',
      destructive: true,
      apply: () => this.deleteRow(),
    },
    {
      label: 'Delete column',
      icon: 'lucideTrash2',
      destructive: true,
      apply: () => this.deleteColumn(),
    },
    {
      label: 'Delete table',
      icon: 'lucideTrash2',
      destructive: true,
      apply: () => this.deleteTable(),
    },
  ];

  private hovered: HTMLTableCellElement | null = null;
  private target: HTMLTableCellElement | null = null;
  private pendingCaretPath: readonly number[] | null = null;

  constructor(
    private readonly editor: () => HTMLElement,
    private readonly shell: () => HTMLElement | null,
    private readonly selection: EditorSelection,
    private readonly edited: () => void,
  ) {}

  hover(element: EventTarget | null): void {
    this.hovered =
      element instanceof HTMLElement
        ? this.selection.cellAncestor(element)
        : null;
  }

  sync(): void {
    const target = this.hovered ?? this.selection.cellAncestor();

    if (!this.menuOpen() && target !== this.target) {
      this.target = target;
    }

    const table = this.targetTable();
    const shell = this.shell();
    if (!table || !shell) {
      this.controls.set(null);
      return;
    }

    const rect = table.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    const top = rect.top - shellRect.top;
    const left = rect.left - shellRect.left;

    this.controls.set({
      addRow: { top: top + rect.height, left: left + rect.width / 2 },
      addColumn: { top: top + rect.height / 2, left: left + rect.width },
      menu: { top: top - 30, left: left + rect.width },
    });
  }

  clearTargets(): void {
    this.hovered = null;
    this.target = null;
    this.menuOpen.set(false);
    this.controls.set(null);
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  run(action: TableAction): void {
    action.apply();
    this.menuOpen.set(false);
    this.refocus();
  }

  insert(rows: number, columns: number): void {
    this.selection.restore();

    if (this.selection.codeBlockAncestor() || this.selection.cellAncestor()) {
      return;
    }

    const block = this.selection.currentBlock();
    const anchor = block ?? this.editor().lastElementChild;
    const table = this.buildTable(
      clampTableSize(rows),
      clampTableSize(columns),
    );

    if (block && isEmptyElement(block) && !block.closest('li')) {
      block.replaceWith(table);
    } else if (anchor) {
      anchor.after(table);
    } else {
      this.editor().appendChild(table);
    }

    if (!(table.nextElementSibling instanceof HTMLElement)) {
      table.after(createEmptyParagraph());
    }

    const firstCell = table.querySelector('th, td');
    if (firstCell) {
      this.selection.placeCaretIn(firstCell);
    }

    this.edited();
  }

  appendRow(): void {
    const table = this.targetTable();
    const body = table?.tBodies[0] ?? null;
    if (!table || !body) {
      return;
    }

    const row = this.buildRow(this.columnCount(table), false);
    body.appendChild(row);
    this.moveCaretTo(row.cells[0] ?? row);
    this.edited();
    this.refocus();
  }

  appendColumn(): void {
    const table = this.targetTable();
    if (!table) {
      return;
    }

    const index = this.columnCount(table);
    this.insertColumnAt(table, index);
    this.moveCaretTo(table.rows[0]?.cells[index] ?? table);
    this.edited();
    this.refocus();
  }

  /** Returns true when the event was consumed. */
  handleKeydown(event: KeyboardEvent, cell: HTMLTableCellElement): boolean {
    const table = cell.closest('table');
    if (!(table instanceof HTMLTableElement)) {
      return false;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      const next = this.adjacentCell(table, cell, event.shiftKey ? -1 : 1);

      if (next) {
        this.selection.selectNodeContents(next);
      } else if (!event.shiftKey) {
        this.target = cell;
        this.appendRow();
        return true;
      }

      this.edited();
      return true;
    }

    if (event.key === 'Enter') {
      event.preventDefault();

      if (event.metaKey || event.ctrlKey) {
        this.exit(table);
      } else {
        document.execCommand('insertLineBreak');
      }

      this.edited();
      return true;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const down = event.key === 'ArrowDown';
      if (!this.isCaretAtEdge(cell, down ? 'end' : 'start')) {
        return false;
      }

      event.preventDefault();
      const sibling = this.verticalCell(table, cell, down ? 1 : -1);
      if (sibling) {
        this.selection.placeCaretIn(sibling);
      } else if (down) {
        this.exit(table);
      } else {
        this.enterBlockBefore(table);
      }

      this.edited();
      return true;
    }

    if (
      event.key === 'Backspace' &&
      isEmptyElement(cell) &&
      (table.textContent ?? '').trim().length === 0
    ) {
      event.preventDefault();
      this.target = cell;
      this.deleteTable();
      return true;
    }

    return false;
  }

  private adjacentCell(
    table: HTMLTableElement,
    cell: HTMLTableCellElement,
    step: number,
  ): HTMLTableCellElement | null {
    const cells = Array.from(
      table.querySelectorAll<HTMLTableCellElement>('th, td'),
    );
    return cells[cells.indexOf(cell) + step] ?? null;
  }

  private verticalCell(
    table: HTMLTableElement,
    cell: HTMLTableCellElement,
    step: number,
  ): HTMLTableCellElement | null {
    const row = cell.parentElement;
    if (!(row instanceof HTMLTableRowElement)) {
      return null;
    }

    const rows = Array.from(table.rows);
    const target = rows[rows.indexOf(row) + step];
    if (!target) {
      return null;
    }

    return (
      target.cells[Math.min(cell.cellIndex, target.cells.length - 1)] ?? null
    );
  }

  private isCaretAtEdge(
    cell: HTMLTableCellElement,
    edge: 'start' | 'end',
  ): boolean {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      return false;
    }

    const range = selection.getRangeAt(0);
    const probe = document.createRange();
    probe.selectNodeContents(cell);

    if (edge === 'start') {
      probe.setEnd(range.startContainer, range.startOffset);
    } else {
      probe.setStart(range.endContainer, range.endOffset);
    }

    return probe.toString().length === 0;
  }

  private exit(table: HTMLTableElement): void {
    const next = table.nextElementSibling;
    if (next instanceof HTMLElement && isEmptyElement(next)) {
      this.selection.placeCaretIn(next);
      return;
    }

    const paragraph = createEmptyParagraph();
    table.after(paragraph);
    this.selection.placeCaretIn(paragraph);
  }

  private enterBlockBefore(table: HTMLTableElement): void {
    const previous = table.previousElementSibling;
    if (previous instanceof HTMLElement) {
      this.selection.placeCaretIn(previous);
      return;
    }

    const paragraph = createEmptyParagraph();
    table.before(paragraph);
    this.selection.placeCaretIn(paragraph);
  }

  private buildTable(rows: number, columns: number): HTMLTableElement {
    const table = document.createElement('table');
    table.className = TABLE_CLASS;

    const head = document.createElement('thead');
    head.appendChild(this.buildRow(columns, true));

    const body = document.createElement('tbody');
    for (let row = 1; row < rows; row++) {
      body.appendChild(this.buildRow(columns, false));
    }

    table.append(head, body);
    return table;
  }

  private buildRow(columns: number, isHeader: boolean): HTMLTableRowElement {
    const row = document.createElement('tr');
    for (let column = 0; column < columns; column++) {
      row.appendChild(createTableCell(undefined, isHeader));
    }
    return row;
  }

  private insertRow(where: 'before' | 'after'): void {
    const cell = this.target;
    const row = cell?.parentElement;
    const table = this.targetTable();
    if (!cell || !(row instanceof HTMLTableRowElement) || !table) {
      return;
    }

    const body = table.tBodies[0];
    if (!body) {
      return;
    }

    const fresh = this.buildRow(this.columnCount(table), false);

    // A row can never be inserted above the header — it would become the header.
    if (row.parentElement === table.tHead) {
      body.prepend(fresh);
    } else if (where === 'before') {
      row.before(fresh);
    } else {
      row.after(fresh);
    }

    this.moveCaretTo(fresh.cells[0] ?? fresh);
    this.edited();
  }

  private insertColumn(where: 'before' | 'after'): void {
    const cell = this.target;
    const table = this.targetTable();
    const row = cell?.parentElement;
    if (!cell || !table || !(row instanceof HTMLTableRowElement)) {
      return;
    }

    const index = cell.cellIndex + (where === 'after' ? 1 : 0);
    const rowIndex = Array.from(table.rows).indexOf(row);
    this.insertColumnAt(table, index);
    this.moveCaretTo(table.rows[rowIndex]?.cells[index] ?? table);
    this.edited();
  }

  private insertColumnAt(table: HTMLTableElement, index: number): void {
    for (const row of Array.from(table.rows)) {
      const isHeader = row.parentElement === table.tHead;
      const cell = createTableCell(undefined, isHeader);
      const reference = row.cells[index] ?? null;

      if (reference) {
        reference.before(cell);
      } else {
        row.appendChild(cell);
      }
    }
  }

  private deleteRow(): void {
    const cell = this.target;
    const row = cell?.parentElement;
    const table = this.targetTable();
    if (!cell || !(row instanceof HTMLTableRowElement) || !table) {
      return;
    }

    if (table.rows.length <= 1 || row.parentElement === table.tHead) {
      this.deleteTable();
      return;
    }

    const fallback = (row.nextElementSibling ??
      row.previousElementSibling) as HTMLTableRowElement | null;
    row.remove();

    this.moveCaretTo(fallback?.cells[cell.cellIndex] ?? fallback ?? table);
    this.edited();
  }

  private deleteColumn(): void {
    const cell = this.target;
    const table = this.targetTable();
    if (!cell || !table) {
      return;
    }

    const index = cell.cellIndex;
    if (this.columnCount(table) <= 1) {
      this.deleteTable();
      return;
    }

    for (const row of Array.from(table.rows)) {
      row.cells[index]?.remove();
    }

    const firstRow = table.rows[0];
    const nextCell =
      firstRow?.cells[Math.min(index, firstRow.cells.length - 1)];
    this.moveCaretTo(nextCell ?? table);
    this.edited();
  }

  private deleteTable(): void {
    const table = this.targetTable();
    if (!table) {
      return;
    }

    const after = table.nextElementSibling;
    if (after instanceof HTMLElement && isEmptyElement(after)) {
      table.remove();
      this.moveCaretTo(after);
    } else {
      const paragraph = createEmptyParagraph();
      table.replaceWith(paragraph);
      this.moveCaretTo(paragraph);
    }

    this.clearTargets();
    this.edited();
  }

  private targetTable(): HTMLTableElement | null {
    const table = this.target?.closest('table');
    return table instanceof HTMLTableElement && this.editor().contains(table)
      ? table
      : null;
  }

  private columnCount(table: HTMLTableElement): number {
    return Array.from(table.rows).reduce(
      (widest, row) => Math.max(widest, row.cells.length),
      0,
    );
  }

  /** `placeCaretIn`, but also remembered for `refocus` — the caret set here
   * does not survive if an overlay control currently holds focus. */
  private moveCaretTo(node: Node): void {
    this.pendingCaretPath = this.selection.nodePath(node);
    this.selection.placeCaretIn(node);
  }

  private refocus(): void {
    const editor = this.editor();
    const path = this.pendingCaretPath;

    const apply = () => {
      editor.focus();
      const target = path ? this.selection.nodeAt(path) : null;
      if (target) {
        this.selection.placeCaretIn(target);
      } else {
        this.selection.restore();
      }
    };

    apply();
    setTimeout(() => {
      apply();
      this.pendingCaretPath = null;
    });
  }
}
