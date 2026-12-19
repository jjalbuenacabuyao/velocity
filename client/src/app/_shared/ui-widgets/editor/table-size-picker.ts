import { signal } from '@angular/core';

const MAX = 6;

export function clampTableSize(value: number): number {
  return Math.min(Math.max(value, 1), MAX);
}

/** The grid in the slash menu that picks a new table's dimensions. */
export class TableSizePicker {
  readonly open = signal(false);
  readonly rows = signal(3);
  readonly columns = signal(3);
  readonly columnCount = MAX;
  readonly cells: readonly { row: number; column: number }[] = Array.from(
    { length: MAX ** 2 },
    (_, index) => ({
      row: Math.floor(index / MAX) + 1,
      column: (index % MAX) + 1,
    }),
  );

  show(): void {
    this.rows.set(3);
    this.columns.set(3);
    this.open.set(true);
  }

  resize(rows: number, columns: number): void {
    this.rows.set(clampTableSize(rows));
    this.columns.set(clampTableSize(columns));
  }

  isSelected(row: number, column: number): boolean {
    return row <= this.rows() && column <= this.columns();
  }

  /** Grows or shrinks the choice; false for any key that isn't an arrow. */
  handleArrow(key: string): boolean {
    const rows = this.rows();
    const columns = this.columns();

    switch (key) {
      case 'ArrowDown':
        this.resize(rows + 1, columns);
        return true;
      case 'ArrowUp':
        this.resize(rows - 1, columns);
        return true;
      case 'ArrowRight':
        this.resize(rows, columns + 1);
        return true;
      case 'ArrowLeft':
        this.resize(rows, columns - 1);
        return true;
      default:
        return false;
    }
  }
}
