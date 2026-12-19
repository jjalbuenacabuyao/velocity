import { signal } from '@angular/core';
import { Position, SlashCommand, SlashGroup } from './editor-options';

/** State of the built-in slash menu: what opened it and which item is on. */
export class SlashMenu {
  readonly open = signal(false);
  readonly activeIndex = signal(0);
  readonly position = signal<Position>({ top: 0, left: 0 });
  /** The `/` to remove once a command is picked. */
  trigger: Range | null = null;

  show(position: Position | null): void {
    if (position) {
      this.position.set(position);
    }
    this.open.set(true);
  }

  close(): void {
    this.open.set(false);
    this.trigger = null;
  }

  step(by: number, count: number): void {
    this.activeIndex.update((index) => (index + by + count) % count);
  }

  /** True while the caret is still right after the `/` that opened the menu. */
  isCaretAtTrigger(): boolean {
    const trigger = this.trigger;
    const selection = window.getSelection();
    if (
      !trigger ||
      !selection ||
      selection.rangeCount === 0 ||
      !selection.isCollapsed
    ) {
      return false;
    }

    const current = selection.getRangeAt(0);
    return (
      current.startContainer === trigger.endContainer &&
      current.startOffset === trigger.endOffset
    );
  }
}

/** The range of a `/` just typed before the caret, if there is one. */
export function findSlashTrigger(editor: HTMLElement): Range | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const container = range.startContainer;
  const offset = range.startOffset;

  if (
    container.nodeType !== Node.TEXT_NODE ||
    offset === 0 ||
    !editor.contains(container)
  ) {
    return null;
  }

  const text = container.textContent ?? '';
  if (text[offset - 1] !== '/') {
    return null;
  }

  const slashRange = document.createRange();
  slashRange.setStart(container, offset - 1);
  slashRange.setEnd(container, offset);
  return slashRange;
}

export function groupSlashCommands(
  commands: readonly SlashCommand[],
): readonly SlashGroup[] {
  const groups: {
    label: string;
    items: { command: SlashCommand; index: number }[];
  }[] = [];

  commands.forEach((command, index) => {
    let group = groups.find((candidate) => candidate.label === command.group);
    if (!group) {
      group = { label: command.group, items: [] };
      groups.push(group);
    }
    group.items.push({ command, index });
  });

  return groups;
}
