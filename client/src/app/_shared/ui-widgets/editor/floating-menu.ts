import { Position } from './editor-options';
import { EditorSelection } from './editor-selection';

const MENU_ITEMS = 'button:not(:disabled):not([aria-disabled="true"])';

export const MENU_NAVIGATION_KEYS = [
  'ArrowDown',
  'ArrowRight',
  'ArrowUp',
  'ArrowLeft',
  'Home',
  'End',
];

/** Where the formatting toolbar goes for a selection, kept on screen. */
export function toolbarPosition(rect: DOMRect): Position {
  const estimatedMenuWidth = 336;
  // Wide enough that the end buttons' tooltips still fit above them; flipped
  // to the side, they would cover the neighbouring button.
  const viewportPadding = 20;
  const preferredLeft = rect.left + rect.width / 2;
  const minLeft = viewportPadding + estimatedMenuWidth / 2;
  const maxLeft = window.innerWidth - viewportPadding - estimatedMenuWidth / 2;
  const left = Math.min(Math.max(preferredLeft, minLeft), maxLeft);
  const hasRoomAbove = rect.top >= 52;
  const top = hasRoomAbove ? rect.top - 48 : rect.bottom + 8;

  return { top, left };
}

/** Just under the caret, or under its block where the caret has no box. */
export function caretMenuPosition(selection: EditorSelection): Position | null {
  const current = window.getSelection();
  if (!current || current.rangeCount === 0) {
    return null;
  }

  const range = current.getRangeAt(0);
  let rect = range.getBoundingClientRect();

  if (rect.width === 0 && rect.height === 0) {
    const block = selection.blockAncestor(range.startContainer);
    if (!block) {
      return null;
    }
    rect = block.getBoundingClientRect();
  }

  return { top: rect.bottom + 4, left: rect.left };
}

export function focusFirstMenuItem(
  menu: HTMLElement | null,
  containerSelector: string,
): void {
  menu
    ?.querySelector(containerSelector)
    ?.querySelector<HTMLElement>(MENU_ITEMS)
    ?.focus();
}

/** Moves focus within the submenu or menubar that currently has it. */
export function focusMenuItem(menu: HTMLElement | null, key: string): void {
  if (!menu) {
    return;
  }

  const active =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const container =
    active?.closest('.submenu') ?? active?.closest('.editor-menubar') ?? menu;
  const items = Array.from(container.querySelectorAll<HTMLElement>(MENU_ITEMS));

  if (items.length === 0) {
    return;
  }

  const activeIndex = active ? items.indexOf(active) : -1;
  const nextIndex =
    key === 'Home'
      ? 0
      : key === 'End'
        ? items.length - 1
        : key === 'ArrowUp' || key === 'ArrowLeft'
          ? (activeIndex - 1 + items.length) % items.length
          : (activeIndex + 1) % items.length;

  items[nextIndex]?.focus();
}
