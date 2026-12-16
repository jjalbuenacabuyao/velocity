import { Clipboard } from '@angular/cdk/clipboard';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  ElementRef,
  effect,
  inject,
  input,
  model,
  OnDestroy,
  output,
  signal,
  untracked,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideALargeSmall,
  lucideArrowDown,
  lucideArrowLeft,
  lucideArrowRight,
  lucideArrowUp,
  lucideBold,
  lucideCheck,
  lucideChevronDown,
  lucideCode,
  lucideCopy,
  lucideEllipsis,
  lucideHeading1,
  lucideHeading2,
  lucideHeading3,
  lucideHeading4,
  lucideItalic,
  lucideLink,
  lucideList,
  lucideListChecks,
  lucideListOrdered,
  lucidePlus,
  lucideSquareCode,
  lucideStrikethrough,
  lucideTable,
  lucideTrash2,
  lucideUnderline,
} from '@ng-icons/lucide';
import { MenuBar, MenuItem } from '@angular/aria/menu';
import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { isApplePlatform } from '@_shared/utils/platform';

type EditorCommand = 'bold' | 'italic' | 'underline' | 'strikeThrough' | 'code';
type BlockType = 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'pre';
type ListType = 'ul' | 'ol' | 'checklist';
type NormalizeMode = 'editing' | 'output';
type SelectionPoint = { container: Node; offset: number };
type SelectionSnapshot = { start: SelectionPoint; end: SelectionPoint };
type ActiveState = keyof ActiveStates;

type ActiveStates = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  code: boolean;
  codeBlock: boolean;
  orderedList: boolean;
  unorderedList: boolean;
  checklist: boolean;
  link: boolean;
  table: boolean;
};

type TableAction = {
  label: string;
  icon: string;
  destructive: boolean;
  apply: () => void;
};

/** Where the three table overlays sit, relative to the editor shell. */
type TableControlPositions = {
  addRow: OverlayPosition;
  addColumn: OverlayPosition;
  menu: OverlayPosition;
};

type FloatingMenuPosition = {
  top: number;
  left: number;
};

type OverlayPosition = {
  top: number;
  left: number;
};

export type SlashCommand = {
  label: string;
  icon: string;
  group: string;
  apply: () => void;
};

export type SlashGroup = {
  label: string;
  items: readonly { command: SlashCommand; index: number }[];
};

const EMPTY_EDITOR_HTML = '<p><br></p>';
const CODE_BLOCK_CLASS = 'code-block';
const CODE_INDENT = '  ';
const TABLE_CLASS = 'editor-table';
/** Upper bound of the slash-menu size picker, and so of an inserted table. */
const TABLE_PICKER_MAX = 6;

/**
 * A `/` menu projected into the editor. While one is present it replaces the
 * built-in menu.
 */
export abstract class ExternalSlashMenu {
  abstract isOpen(): boolean;
  /** Closes the menu as an Escape would, so typing on doesn't reopen it. */
  abstract dismiss(): void;
}

/** The icons `slashCommands` name, for a projected menu to register. */
export const SLASH_COMMAND_ICONS = {
  lucideALargeSmall,
  lucideHeading1,
  lucideHeading2,
  lucideHeading3,
  lucideHeading4,
  lucideList,
  lucideListChecks,
  lucideListOrdered,
  lucideSquareCode,
  lucideTable,
};

/** Keys an open slash menu handles itself. */
const SLASH_MENU_KEYS = ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'];

@Component({
  selector: 'vel-editor',
  imports: [
    HlmButton,
    HlmInput,
    HlmTooltipImports,
    MenuBar,
    MenuItem,
    NgIcon,
    Toolbar,
    ToolbarWidget,
  ],
  templateUrl: './editor.html',
  styleUrl: './editor.css',
  viewProviders: [
    provideIcons({
      lucideArrowDown,
      lucideArrowLeft,
      lucideArrowRight,
      lucideArrowUp,
      lucideBold,
      lucideCheck,
      lucideChevronDown,
      lucideCode,
      lucideCopy,
      lucideEllipsis,
      lucideHeading1,
      lucideHeading2,
      lucideHeading3,
      lucideHeading4,
      lucideItalic,
      lucideLink,
      lucideList,
      lucideListChecks,
      lucideListOrdered,
      lucidePlus,
      lucideSquareCode,
      lucideStrikethrough,
      lucideALargeSmall,
      lucideTable,
      lucideTrash2,
      lucideUnderline,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class Editor
  implements FormValueControl<string>, AfterViewInit, OnDestroy
{
  readonly placeholder = input('Write something...');
  readonly value = model('');
  readonly touched = model(false);
  readonly dirty = input(false);
  readonly disabled = input(false);
  readonly invalid = input(false);
  readonly plain = input(false);
  /** Accessible name of the writing surface. */
  readonly label = input<string | null>(null);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);

  readonly htmlChange = output<string>();
  readonly blurred = output<FocusEvent>();

  protected readonly selectionMenuOpen = signal(false);
  protected readonly textMenuOpen = signal(false);
  protected readonly listMenuOpen = signal(false);
  protected readonly linkMenuOpen = signal(false);
  protected readonly linkUrl = signal('');
  protected readonly contentEmpty = signal(true);
  protected readonly floatingPosition = signal<FloatingMenuPosition>({
    top: 0,
    left: 0,
  });
  protected readonly activeBlockLabel = signal('Regular text');
  protected readonly activeStates = signal<ActiveStates>({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    code: false,
    codeBlock: false,
    orderedList: false,
    unorderedList: false,
    checklist: false,
    link: false,
    table: false,
  });

  /** Position of the floating copy button, relative to the editor shell. */
  protected readonly copyButtonPosition = signal<OverlayPosition | null>(null);
  protected readonly codeCopied = signal(false);

  /** Position of the table row/column overlays, relative to the editor shell. */
  protected readonly tableControlPositions =
    signal<TableControlPositions | null>(null);
  protected readonly tableMenuOpen = signal(false);
  protected readonly tableSizePickerOpen = signal(false);
  protected readonly tableSizeRows = signal(3);
  protected readonly tableSizeColumns = signal(3);
  protected readonly tableSizeCells: readonly {
    row: number;
    column: number;
  }[] = Array.from({ length: TABLE_PICKER_MAX ** 2 }, (_, index) => ({
    row: Math.floor(index / TABLE_PICKER_MAX) + 1,
    column: (index % TABLE_PICKER_MAX) + 1,
  }));
  protected readonly tableSizeColumnCount = TABLE_PICKER_MAX;

  protected readonly slashMenuOpen = signal(false);
  protected readonly slashMenuActiveIndex = signal(0);
  protected readonly slashMenuPosition = signal<FloatingMenuPosition>({
    top: 0,
    left: 0,
  });
  private slashMenuTriggerRange: Range | null = null;
  protected readonly activeBlockIcon = computed(
    () =>
      this.textTypes.find((type) => type.label === this.activeBlockLabel())
        ?.icon ?? 'lucideALargeSmall',
  );
  protected readonly showInvalid = computed(
    () => this.invalid() && (this.dirty() || this.touched()),
  );

  protected readonly shortcutPrefix = isApplePlatform() ? '⌘' : 'Ctrl+';

  protected readonly textTypes: readonly {
    value: BlockType;
    label: string;
    icon: string;
  }[] = [
    { value: 'p', label: 'Regular text', icon: 'lucideALargeSmall' },
    { value: 'h1', label: 'Heading 1', icon: 'lucideHeading1' },
    { value: 'h2', label: 'Heading 2', icon: 'lucideHeading2' },
    { value: 'h3', label: 'Heading 3', icon: 'lucideHeading3' },
    { value: 'h4', label: 'Heading 4', icon: 'lucideHeading4' },
    { value: 'pre', label: 'Code block', icon: 'lucideSquareCode' },
  ];

  protected readonly listTypes: readonly {
    value: ListType;
    label: string;
    icon: string;
  }[] = [
    { value: 'ul', label: 'Bullet list', icon: 'lucideList' },
    { value: 'ol', label: 'Number list', icon: 'lucideListOrdered' },
    { value: 'checklist', label: 'Checklist', icon: 'lucideListChecks' },
  ];

  readonly slashCommands: readonly SlashCommand[] = [
    {
      label: 'Paragraph',
      icon: 'lucideALargeSmall',
      group: 'Text',
      apply: () => this.setBlockType('p'),
    },
    {
      label: 'Heading 1',
      icon: 'lucideHeading1',
      group: 'Text',
      apply: () => this.setBlockType('h1'),
    },
    {
      label: 'Heading 2',
      icon: 'lucideHeading2',
      group: 'Text',
      apply: () => this.setBlockType('h2'),
    },
    {
      label: 'Heading 3',
      icon: 'lucideHeading3',
      group: 'Text',
      apply: () => this.setBlockType('h3'),
    },
    {
      label: 'Heading 4',
      icon: 'lucideHeading4',
      group: 'Text',
      apply: () => this.setBlockType('h4'),
    },
    {
      label: 'Bullet list',
      icon: 'lucideList',
      group: 'Lists',
      apply: () => this.setListType('ul'),
    },
    {
      label: 'Numbered list',
      icon: 'lucideListOrdered',
      group: 'Lists',
      apply: () => this.setListType('ol'),
    },
    {
      label: 'Checklist',
      icon: 'lucideListChecks',
      group: 'Lists',
      apply: () => this.setListType('checklist'),
    },
    {
      label: 'Code block',
      icon: 'lucideSquareCode',
      group: 'Code',
      apply: () => this.setBlockType('pre'),
    },
    {
      label: 'Table',
      icon: 'lucideTable',
      group: 'Table',
      apply: () => this.openTableSizePicker(),
    },
  ];

  /** The same commands, bucketed by `group` but keeping their flat index so
   * arrow-key navigation stays a single linear list. */
  readonly slashGroups: readonly SlashGroup[] = this.groupSlashCommands();

  private readonly editorShell =
    viewChild.required<ElementRef<HTMLDivElement>>('editorShell');
  private readonly editor =
    viewChild.required<ElementRef<HTMLDivElement>>('editor');
  private readonly floatingMenu =
    viewChild<ElementRef<HTMLDivElement>>('floatingMenu');
  private readonly linkInput =
    viewChild<ElementRef<HTMLInputElement>>('linkInput');
  private readonly slashMenu =
    viewChild<ElementRef<HTMLDivElement>>('slashMenu');
  private readonly externalSlashMenu = contentChild(ExternalSlashMenu);
  private readonly clipboard = inject(Clipboard);
  private savedRange: Range | null = null;
  private readonly taskGutterWidth = 26;
  private hoveredCodeBlock: HTMLElement | null = null;
  private caretCodeBlock: HTMLElement | null = null;
  private copyTarget: HTMLElement | null = null;
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;
  private hoveredCell: HTMLTableCellElement | null = null;
  private caretCell: HTMLTableCellElement | null = null;
  /** The cell the overlay controls and the menu act on. */
  private tableTarget: HTMLTableCellElement | null = null;
  private pendingCaretPath: readonly number[] | null = null;
  private destroyed = false;
  private readonly onSelectionChange = () => {
    // The link input takes the document selection with it. The bubble has to
    // keep describing the text it was opened for.
    if (this.isFocusInBubble()) {
      return;
    }

    this.saveSelection();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.updateSelectionMenu();
    this.syncOverlays();
  };

  private readonly onDocumentPointerDown = (event: Event) => {
    if (!this.tableMenuOpen()) {
      return;
    }

    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('.table-menu-trigger') !== null
    ) {
      return;
    }

    this.tableMenuOpen.set(false);
  };

  constructor() {
    effect(() => {
      const value = this.getEditableHtmlFromValue(this.value());
      const editor = this.getEditorElement();

      // Never rewrite the text under someone working on it, which includes
      // being in the bubble's link input or a dropdown.
      if (
        editor === document.activeElement ||
        untracked(() => this.isFocusInBubble())
      ) {
        return;
      }

      if (editor && editor.innerHTML !== value) {
        editor.innerHTML = value;
        this.contentEmpty.set(this.isEditorEmpty(editor));

        // Every block just got replaced; drop the stale overlay targets.
        this.hoveredCodeBlock = null;
        this.caretCodeBlock = null;
        this.copyTarget = null;
        this.copyButtonPosition.set(null);
        this.clearTableTargets();
      }
    });
  }

  ngAfterViewInit(): void {
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.addEventListener('selectionchange', this.onSelectionChange);
    document.addEventListener('pointerdown', this.onDocumentPointerDown, true);
    this.refreshActiveStates();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    document.removeEventListener('selectionchange', this.onSelectionChange);
    document.removeEventListener(
      'pointerdown',
      this.onDocumentPointerDown,
      true,
    );
    this.clearCopyResetTimer();
  }

  protected onEditorInput(event?: Event): void {
    this.clearEmptyEditor(event);
    this.normalizeChecklists();
    this.normalizeTablesInPlace();
    this.ensureTrailingEscapeBlock();
    this.saveSelection();
    this.emitHtml();
    this.updateActiveBlock();
    this.refreshActiveStates();
    if (!this.externalSlashMenu()) {
      this.updateSlashMenu();
    }
    this.syncOverlays();
  }

  protected onEditorKeydown(event: KeyboardEvent): void {
    // An open projected menu owns these keys.
    const external = this.externalSlashMenu();
    if (
      external &&
      SLASH_MENU_KEYS.includes(event.key) &&
      (event.defaultPrevented || external.isOpen())
    ) {
      // The menu would dismiss from `document`, but a surrounding dialog hears
      // Escape on `body` first and would close. Stop it here instead.
      if (event.key === 'Escape') {
        external.dismiss();
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }

    if (this.tableMenuOpen()) {
      this.tableMenuOpen.set(false);
    }

    if (
      this.slashMenuOpen() &&
      this.tableSizePickerOpen() &&
      this.handleTableSizePickerKeydown(event)
    ) {
      return;
    }

    if (event.key === 'Escape') {
      if (this.anyMenuOpen()) {
        event.preventDefault();
        event.stopPropagation();
        this.closeMenus();
      }
      return;
    }

    if (this.slashMenuOpen()) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.slashMenuActiveIndex.update(
          (i) => (i + 1) % this.slashCommands.length,
        );
        this.scrollActiveSlashItemIntoView();
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.slashMenuActiveIndex.update(
          (i) =>
            (i - 1 + this.slashCommands.length) % this.slashCommands.length,
        );
        this.scrollActiveSlashItemIntoView();
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        this.applySlashCommand(this.slashCommands[this.slashMenuActiveIndex()]);
        return;
      }
    }

    const cell = this.getCellAncestor();
    if (cell && this.handleTableKeydown(event, cell)) {
      return;
    }

    const codeBlock = this.getCodeBlockAncestor();
    if (codeBlock && this.handleCodeBlockKeydown(event, codeBlock)) {
      return;
    }

    if ((event.metaKey || event.ctrlKey) && !event.shiftKey) {
      const key = event.key.toLowerCase();
      if (key === 'b' || key === 'i' || key === 'u') {
        event.preventDefault();
        this.runCommand(
          key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline',
        );
        return;
      }
      if (key === 'e') {
        event.preventDefault();
        this.runCommand('code');
      }
    }
  }

  /**
   * Code blocks own their own keyboard model: newlines instead of new blocks,
   * literal tabs, and explicit ways out so the caret can never get stuck.
   * Returns true when the event was consumed.
   */
  private handleCodeBlockKeydown(
    event: KeyboardEvent,
    pre: HTMLElement,
  ): boolean {
    const code = this.getCodeElement(pre);
    const selection = window.getSelection();
    if (!code || !selection || selection.rangeCount === 0) {
      return false;
    }

    const range = selection.getRangeAt(0);
    const text = code.textContent ?? '';
    const start = this.getCodeOffset(
      code,
      range.startContainer,
      range.startOffset,
    );
    const end = this.getCodeOffset(code, range.endContainer, range.endOffset);
    // The block always carries one trailing newline so the last line renders;
    // it is not part of what the user typed.
    const typed = text.replace(/\n$/, '');

    if (event.key === 'Enter') {
      event.preventDefault();

      const atEnd = start === end && start >= typed.length;
      if (event.metaKey || event.ctrlKey || (atEnd && typed.endsWith('\n'))) {
        this.exitCodeBlock(pre, typed.replace(/\n+$/, ''));
        return true;
      }

      this.writeCodeText(
        code,
        text.slice(0, start) + '\n' + text.slice(end),
        start + 1,
      );
      this.afterCodeEdit();
      return true;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      if (event.shiftKey) {
        this.outdentCodeLine(code, text, start);
      } else {
        this.writeCodeText(
          code,
          text.slice(0, start) + CODE_INDENT + text.slice(end),
          start + CODE_INDENT.length,
        );
      }
      this.afterCodeEdit();
      return true;
    }

    if (event.key === 'Backspace' && start === end && start === 0) {
      event.preventDefault();
      if (typed.length === 0) {
        this.replaceCodeBlockWithParagraph(pre);
      } else {
        this.fromCodeBlock(pre, 'p');
      }
      this.afterCodeEdit();
      return true;
    }

    if (
      event.key === 'ArrowDown' &&
      start === end &&
      start >= typed.length &&
      pre === this.editor().nativeElement.lastElementChild
    ) {
      event.preventDefault();
      this.exitCodeBlock(pre, typed);
      this.afterCodeEdit();
      return true;
    }

    if (
      event.key === 'ArrowUp' &&
      start === end &&
      start === 0 &&
      pre === this.editor().nativeElement.firstElementChild
    ) {
      event.preventDefault();
      const paragraph = this.createEmptyParagraph();
      pre.before(paragraph);
      this.placeCaretIn(paragraph);
      this.afterCodeEdit();
      return true;
    }

    return false;
  }

  private handleTableKeydown(
    event: KeyboardEvent,
    cell: HTMLTableCellElement,
  ): boolean {
    const table = cell.closest('table');
    if (!(table instanceof HTMLTableElement)) {
      return false;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      const next = event.shiftKey
        ? this.getAdjacentCell(table, cell, -1)
        : this.getAdjacentCell(table, cell, 1);

      if (next) {
        this.selectNodeContents(next);
      } else if (!event.shiftKey) {
        // Past the last cell, grow the table rather than dead-ending.
        this.tableTarget = cell;
        this.appendTableRow();
        return true;
      }

      this.afterStructuralEdit();
      return true;
    }

    if (event.key === 'Enter') {
      event.preventDefault();

      if (event.metaKey || event.ctrlKey) {
        this.exitTable(table);
      } else {
        // A cell holds inline content only, so Enter is a soft break.
        document.execCommand('insertLineBreak');
      }

      this.afterStructuralEdit();
      return true;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const down = event.key === 'ArrowDown';
      if (!this.isCaretAtCellEdge(cell, down ? 'end' : 'start')) {
        return false;
      }

      event.preventDefault();
      const sibling = this.getVerticalCell(table, cell, down ? 1 : -1);
      if (sibling) {
        this.placeCaretIn(sibling);
      } else if (down) {
        this.exitTable(table);
      } else {
        this.enterBlockBefore(table);
      }

      this.afterStructuralEdit();
      return true;
    }

    if (
      event.key === 'Backspace' &&
      this.isEditorEmpty(cell) &&
      (table.textContent ?? '').trim().length === 0
    ) {
      event.preventDefault();
      this.tableTarget = cell;
      this.deleteTable();
      return true;
    }

    return false;
  }

  /** Walks the grid in reading order; `step` is +1 forward, -1 back. */
  private getAdjacentCell(
    table: HTMLTableElement,
    cell: HTMLTableCellElement,
    step: number,
  ): HTMLTableCellElement | null {
    const cells = Array.from(
      table.querySelectorAll<HTMLTableCellElement>('th, td'),
    );
    return cells[cells.indexOf(cell) + step] ?? null;
  }

  /** Same column, `step` rows away. */
  private getVerticalCell(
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

  private isCaretAtCellEdge(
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

  private exitTable(table: HTMLTableElement): void {
    const next = table.nextElementSibling;
    if (next instanceof HTMLElement && this.isEditorEmpty(next)) {
      this.placeCaretIn(next);
      return;
    }

    const paragraph = this.createEmptyParagraph();
    table.after(paragraph);
    this.placeCaretIn(paragraph);
  }

  private enterBlockBefore(table: HTMLTableElement): void {
    const previous = table.previousElementSibling;
    if (previous instanceof HTMLElement) {
      this.placeCaretIn(previous);
      return;
    }

    const paragraph = this.createEmptyParagraph();
    table.before(paragraph);
    this.placeCaretIn(paragraph);
  }

  protected onEditorPaste(event: ClipboardEvent): void {
    const pre = this.getCodeBlockAncestor();
    const code = pre ? this.getCodeElement(pre) : null;
    const selection = window.getSelection();
    if (!code || !selection || selection.rangeCount === 0) {
      return;
    }

    event.preventDefault();
    const pasted = event.clipboardData?.getData('text/plain') ?? '';
    const range = selection.getRangeAt(0);
    const text = code.textContent ?? '';
    const start = this.getCodeOffset(
      code,
      range.startContainer,
      range.startOffset,
    );
    const end = this.getCodeOffset(code, range.endContainer, range.endOffset);

    this.writeCodeText(
      code,
      text.slice(0, start) + pasted + text.slice(end),
      start + pasted.length,
    );
    this.afterCodeEdit();
  }

  /**
   * Only the editable surface reports hover. The copy button is a sibling
   * overlay, so moving the pointer onto it fires nothing here and the target
   * stays put — and leaving the shell entirely is handled in CSS
   * (`.editor-shell:hover`), which avoids a mouseleave that would yank the
   * button away before it could be clicked.
   */
  protected onEditorMouseOver(event: MouseEvent): void {
    const target = event.target;
    this.hoveredCodeBlock =
      target instanceof HTMLElement
        ? target.closest<HTMLElement>(`pre.${CODE_BLOCK_CLASS}`)
        : null;
    this.hoveredCell =
      target instanceof HTMLElement ? this.getCellAncestor(target) : null;
    this.syncOverlays();
  }

  protected copyActiveCodeBlock(): void {
    const target = this.hoveredCodeBlock ?? this.caretCodeBlock;
    const code = target ? this.getCodeElement(target) : null;
    if (!code) {
      return;
    }

    if (!this.clipboard.copy((code.textContent ?? '').replace(/\n$/, ''))) {
      return;
    }

    this.clearCopyResetTimer();
    this.codeCopied.set(true);
    this.copyResetTimer = setTimeout(() => this.codeCopied.set(false), 1500);
  }

  protected onEditorSelectionChange(): void {
    this.saveSelection();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.updateSelectionMenu();
    this.syncOverlays();

    if (
      this.slashMenuOpen() &&
      !this.tableSizePickerOpen() &&
      !this.isCaretAtSlashTrigger()
    ) {
      this.closeSlashMenu();
    }
  }

  protected onEditorKeyup(event: KeyboardEvent): void {
    // Escape moves no caret, and re-reading the selection would reopen the
    // toolbar its keydown just closed.
    if (event.key === 'Escape') return;

    this.onEditorSelectionChange();
  }

  protected onEditorMouseDown(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }

    const item = target.closest('li.task-item');
    if (!item) {
      return;
    }

    const rect = item.getBoundingClientRect();
    if (event.clientX - rect.left > this.taskGutterWidth) {
      return;
    }

    event.preventDefault();
    const checked = item.getAttribute('data-checked') === 'true';
    item.setAttribute('data-checked', String(!checked));
    this.emitHtml();
  }

  protected onSlashMenuMouseDown(event: MouseEvent): void {
    event.preventDefault();
  }

  /** The contenteditable element, for a projected slash menu to attach to. */
  surface(): HTMLElement {
    return this.editor().nativeElement;
  }

  /** Runs a command picked in a projected menu; `range` covers what was typed. */
  runSlashCommand(command: SlashCommand, range: Range): void {
    this.slashMenuTriggerRange = range;
    this.applySlashCommand(command);

    // The table command goes on to ask for a size, in the built-in popup.
    if (this.tableSizePickerOpen()) {
      const position = this.getCaretFloatingPosition();
      if (position) {
        this.slashMenuPosition.set(position);
      }
      this.slashMenuOpen.set(true);
      this.emitHtml();
    }
  }

  protected applySlashCommand(command: SlashCommand): void {
    const range = this.slashMenuTriggerRange;
    if (!range) {
      this.closeSlashMenu();
      return;
    }

    const block = this.getBlockAncestor(range.startContainer);
    range.deleteContents();

    const newRange = document.createRange();
    if (block && this.isEditorEmpty(block)) {
      block.replaceChildren(document.createElement('br'));
      newRange.selectNodeContents(block);
    } else {
      newRange.setStart(range.startContainer, range.startOffset);
    }
    newRange.collapse(true);

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(newRange);
    this.savedRange = newRange.cloneRange();

    command.apply();
  }

  protected onEditorBlur(event: FocusEvent): void {
    this.touched.set(true);
    setTimeout(() => {
      // Removing a focused editor blurs it; by now there is no one to tell.
      if (this.destroyed) return;

      const activeElement = document.activeElement;
      const editor = this.editor().nativeElement;
      const menu = this.floatingMenu()?.nativeElement;

      if (
        activeElement &&
        activeElement !== document.body &&
        (editor.contains(activeElement) || menu?.contains(activeElement))
      ) {
        return;
      }

      this.closeMenus();
      this.blurred.emit(event);
    });
  }

  protected runCommand(command: EditorCommand): void {
    this.restoreSelection();

    // Inline marks are meaningless inside a code block, and execCommand would
    // happily inject <b>/<i> into the source text.
    if (this.getCodeBlockAncestor()) {
      return;
    }

    if (command === 'code') {
      this.toggleInlineCode();
    } else {
      document.execCommand(command);
    }

    this.afterFormatting();
  }

  protected setBlockType(type: BlockType): void {
    this.restoreSelection();

    if (this.getCellAncestor()) {
      this.textMenuOpen.set(false);
      this.returnToSelection();
      return;
    }

    const codeBlock = this.getCodeBlockAncestor();
    if (type === 'pre') {
      if (codeBlock) {
        this.fromCodeBlock(codeBlock, 'p');
      } else {
        this.toCodeBlock();
      }
    } else if (codeBlock) {
      this.fromCodeBlock(codeBlock, type);
    } else if (!this.applyPartialBlockType(type)) {
      document.execCommand('formatBlock', false, type);
    }

    this.textMenuOpen.set(false);
    this.afterFormatting();
  }

  protected setListType(type: ListType): void {
    this.restoreSelection();

    if (this.getCodeBlockAncestor() || this.getCellAncestor()) {
      this.listMenuOpen.set(false);
      this.returnToSelection();
      return;
    }

    const block = this.getCurrentBlock();
    const list = this.getClosestList(block);

    if (list) {
      if (this.getEffectiveListType(list) === type) {
        this.unwrapList(list, block);
      } else {
        this.convertList(list, type);
      }
    } else {
      this.createListFromSelection(type);
    }

    this.listMenuOpen.set(false);
    this.afterFormatting();
  }

  protected readonly tableActions: readonly TableAction[] = [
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

  protected openTableSizePicker(): void {
    this.tableSizeRows.set(3);
    this.tableSizeColumns.set(3);
    this.tableSizePickerOpen.set(true);
  }

  protected setTableSize(rows: number, columns: number): void {
    this.tableSizeRows.set(this.clampTableSize(rows));
    this.tableSizeColumns.set(this.clampTableSize(columns));
  }

  protected isTableSizeSelected(row: number, column: number): boolean {
    return row <= this.tableSizeRows() && column <= this.tableSizeColumns();
  }

  protected confirmTableSize(): void {
    const rows = this.tableSizeRows();
    const columns = this.tableSizeColumns();
    this.closeSlashMenu();
    this.insertTable(rows, columns);
  }

  private clampTableSize(value: number): number {
    return Math.min(Math.max(value, 1), TABLE_PICKER_MAX);
  }

  private handleTableSizePickerKeydown(event: KeyboardEvent): boolean {
    const rows = this.tableSizeRows();
    const columns = this.tableSizeColumns();

    switch (event.key) {
      case 'ArrowDown':
        this.setTableSize(rows + 1, columns);
        break;
      case 'ArrowUp':
        this.setTableSize(rows - 1, columns);
        break;
      case 'ArrowRight':
        this.setTableSize(rows, columns + 1);
        break;
      case 'ArrowLeft':
        this.setTableSize(rows, columns - 1);
        break;
      case 'Enter':
      case 'Tab':
        this.confirmTableSize();
        break;
      case 'Escape':
        // Back to the built-in list, or out entirely if it isn't the one in use.
        if (this.externalSlashMenu()) {
          this.closeSlashMenu();
        } else {
          this.tableSizePickerOpen.set(false);
        }
        break;
      default:
        return false;
    }

    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  protected insertTable(rows: number, columns: number): void {
    this.restoreSelection();

    if (this.getCodeBlockAncestor() || this.getCellAncestor()) {
      return;
    }

    const block = this.getCurrentBlock();
    const anchor = block ?? this.editor().nativeElement.lastElementChild;
    const table = this.buildTable(
      this.clampTableSize(rows),
      this.clampTableSize(columns),
    );

    if (block && this.isEditorEmpty(block) && !block.closest('li')) {
      block.replaceWith(table);
    } else if (anchor) {
      anchor.after(table);
    } else {
      this.editor().nativeElement.appendChild(table);
    }

    if (!(table.nextElementSibling instanceof HTMLElement)) {
      table.after(this.createEmptyParagraph());
    }

    const firstCell = table.querySelector('th, td');
    if (firstCell) {
      this.placeCaretIn(firstCell);
    }

    this.afterStructuralEdit();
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
      row.appendChild(this.normalizeTableCell(undefined, isHeader));
    }
    return row;
  }

  protected toggleTableMenu(): void {
    this.tableMenuOpen.update((open) => !open);
  }

  protected onTableControlMouseDown(event: MouseEvent): void {
    // Keep the caret (and therefore `caretCell`) where it is while clicking.
    event.preventDefault();
  }

  protected runTableAction(action: TableAction): void {
    action.apply();
    this.tableMenuOpen.set(false);
    this.refocusEditor();
  }

  protected appendTableRow(): void {
    const table = this.getTargetTable();
    const body = table?.tBodies[0] ?? null;
    if (!table || !body) {
      return;
    }

    const row = this.buildRow(this.getColumnCount(table), false);
    body.appendChild(row);
    this.moveCaretTo(row.cells[0] ?? row);
    this.afterStructuralEdit();
    this.refocusEditor();
  }

  protected appendTableColumn(): void {
    const table = this.getTargetTable();
    if (!table) {
      return;
    }

    const index = this.getColumnCount(table);
    this.insertColumnAt(table, index);
    this.moveCaretTo(table.rows[0]?.cells[index] ?? table);
    this.afterStructuralEdit();
    this.refocusEditor();
  }

  private insertRow(where: 'before' | 'after'): void {
    const cell = this.tableTarget;
    const row = cell?.parentElement;
    const table = this.getTargetTable();
    if (!cell || !(row instanceof HTMLTableRowElement) || !table) {
      return;
    }

    const body = table.tBodies[0];
    if (!body) {
      return;
    }

    const fresh = this.buildRow(this.getColumnCount(table), false);

    // A row can never be inserted above the header — it would become the header.
    if (row.parentElement === table.tHead) {
      body.prepend(fresh);
    } else if (where === 'before') {
      row.before(fresh);
    } else {
      row.after(fresh);
    }

    this.moveCaretTo(fresh.cells[0] ?? fresh);
    this.afterStructuralEdit();
  }

  private insertColumn(where: 'before' | 'after'): void {
    const cell = this.tableTarget;
    const table = this.getTargetTable();
    const row = cell?.parentElement;
    if (!cell || !table || !(row instanceof HTMLTableRowElement)) {
      return;
    }

    const index = cell.cellIndex + (where === 'after' ? 1 : 0);
    const rowIndex = Array.from(table.rows).indexOf(row);
    this.insertColumnAt(table, index);
    this.moveCaretTo(table.rows[rowIndex]?.cells[index] ?? table);
    this.afterStructuralEdit();
  }

  private insertColumnAt(table: HTMLTableElement, index: number): void {
    for (const row of Array.from(table.rows)) {
      const isHeader = row.parentElement === table.tHead;
      const cell = this.normalizeTableCell(undefined, isHeader);
      const reference = row.cells[index] ?? null;

      if (reference) {
        reference.before(cell);
      } else {
        row.appendChild(cell);
      }
    }
  }

  private deleteRow(): void {
    const cell = this.tableTarget;
    const row = cell?.parentElement;
    const table = this.getTargetTable();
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
    this.afterStructuralEdit();
  }

  private deleteColumn(): void {
    const cell = this.tableTarget;
    const table = this.getTargetTable();
    if (!cell || !table) {
      return;
    }

    const index = cell.cellIndex;
    if (this.getColumnCount(table) <= 1) {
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
    this.afterStructuralEdit();
  }

  private deleteTable(): void {
    const table = this.getTargetTable();
    if (!table) {
      return;
    }

    const after = table.nextElementSibling;
    if (after instanceof HTMLElement && this.isEditorEmpty(after)) {
      table.remove();
      this.moveCaretTo(after);
    } else {
      const paragraph = this.createEmptyParagraph();
      table.replaceWith(paragraph);
      this.moveCaretTo(paragraph);
    }

    this.clearTableTargets();
    this.afterStructuralEdit();
  }

  private getTargetTable(): HTMLTableElement | null {
    const table = this.tableTarget?.closest('table');
    return table instanceof HTMLTableElement &&
      this.editor().nativeElement.contains(table)
      ? table
      : null;
  }

  private getColumnCount(table: HTMLTableElement): number {
    return Array.from(table.rows).reduce(
      (widest, row) => Math.max(widest, row.cells.length),
      0,
    );
  }

  private getCellAncestor(node?: Node): HTMLTableCellElement | null {
    const editor = this.getEditorElement();
    const start = node ?? window.getSelection()?.anchorNode ?? null;
    if (!editor || !start) {
      return null;
    }

    const element =
      start instanceof HTMLElement ? start : (start.parentElement ?? null);
    const cell = element?.closest('td, th') ?? null;
    return cell instanceof HTMLTableCellElement && editor.contains(cell)
      ? cell
      : null;
  }

  private clearTableTargets(): void {
    this.hoveredCell = null;
    this.caretCell = null;
    this.tableTarget = null;
    this.tableMenuOpen.set(false);
    this.tableControlPositions.set(null);
  }

  protected createLink(): void {
    if (this.getCodeBlockAncestor()) {
      return;
    }

    const wasOpen = this.linkMenuOpen();

    const currentLink = this.findClosestLink();
    this.linkUrl.set(currentLink?.getAttribute('href') ?? '');
    this.linkMenuOpen.set(!wasOpen);
    this.textMenuOpen.set(false);
    this.listMenuOpen.set(false);

    if (this.linkMenuOpen()) {
      setTimeout(() => this.linkInput()?.nativeElement.focus());
    } else {
      this.returnToSelection();
    }
  }

  protected applyLink(): void {
    this.restoreSelection();

    const url = this.linkUrl().trim();
    if (url.length === 0) {
      document.execCommand('unlink');
    } else {
      document.execCommand('createLink', false, url);
    }

    this.linkMenuOpen.set(false);
    this.afterFormatting();
  }

  protected cancelLink(): void {
    this.linkMenuOpen.set(false);
    this.returnToSelection();
  }

  protected onFloatingMenuMouseDown(event: MouseEvent): void {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest('.link-popover')
    ) {
      return;
    }

    event.preventDefault();
  }

  protected onFloatingMenuKeydown(event: KeyboardEvent): void {
    const inInput = event.target instanceof HTMLInputElement;

    if (event.key === 'Escape') {
      // Hosts read Escape as "discard this edit", and dialogs as "close".
      event.preventDefault();
      event.stopPropagation();
      if (inInput) {
        this.cancelLink();
      } else {
        this.closeMenus();
        this.focusEditor();
      }
      return;
    }

    if (inInput) {
      return;
    }

    const handledKeys = [
      'ArrowDown',
      'ArrowRight',
      'ArrowUp',
      'ArrowLeft',
      'Home',
      'End',
    ];
    if (!handledKeys.includes(event.key)) {
      return;
    }

    event.preventDefault();
    this.focusMenuItem(event.key);
  }

  protected toggleTextMenu(): void {
    const wasOpen = this.textMenuOpen();
    this.leaveLinkInput();
    this.textMenuOpen.set(!wasOpen);
    this.listMenuOpen.set(false);
    this.linkMenuOpen.set(false);

    if (this.textMenuOpen()) {
      setTimeout(() => this.focusFirstMenuItem('.text-submenu'));
    } else {
      this.returnToSelection();
    }
  }

  protected toggleListMenu(): void {
    const wasOpen = this.listMenuOpen();
    this.leaveLinkInput();
    this.listMenuOpen.set(!wasOpen);
    this.textMenuOpen.set(false);
    this.linkMenuOpen.set(false);

    if (this.listMenuOpen()) {
      setTimeout(() => this.focusFirstMenuItem('.list-submenu'));
    } else {
      this.returnToSelection();
    }
  }

  protected closeNestedMenus(): void {
    this.textMenuOpen.set(false);
    this.listMenuOpen.set(false);
    this.linkMenuOpen.set(false);
  }

  protected isActive(action: ActiveState): boolean {
    return this.activeStates()[action];
  }

  private afterFormatting(): void {
    this.emitHtml();
    this.saveSelection();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.syncOverlays();
    // Not `closeMenus`: taking the toolbar down only for the selection to bring
    // it straight back is a visible flicker.
    this.closeNestedMenus();
    this.closeSlashMenu();
    this.tableMenuOpen.set(false);
    this.focusEditor();
    this.updateSelectionMenu();
  }

  /** Same as `afterFormatting`, minus the menu/focus churn — the caret is
   * already where the code-block handlers put it. */
  private afterCodeEdit(): void {
    this.emitHtml();
    this.saveSelection();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.syncOverlays();
  }

  private afterStructuralEdit(): void {
    this.afterCodeEdit();
  }

  private emitHtml(): void {
    const html = this.getNormalizedHtml();
    this.value.set(html);
    this.htmlChange.emit(html);
  }

  private saveSelection(): void {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return;
    }

    const range = selection.getRangeAt(0);
    if (!this.editor().nativeElement.contains(range.commonAncestorContainer)) {
      return;
    }

    this.savedRange = range.cloneRange();
  }

  private restoreSelection(): void {
    if (!this.savedRange) {
      return;
    }

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(this.savedRange);
  }

  private updateSelectionMenu(): void {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      this.hideSelectionMenu();
      return;
    }

    const range = selection.getRangeAt(0);
    if (!this.editor().nativeElement.contains(range.commonAncestorContainer)) {
      this.hideSelectionMenu();
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      this.hideSelectionMenu();
      return;
    }

    this.floatingPosition.set(this.getSelectionFloatingPosition(rect));
    this.selectionMenuOpen.set(true);
  }

  /** The dropdowns live in the bubble, so they never outlast it. */
  private hideSelectionMenu(): void {
    this.selectionMenuOpen.set(false);
    this.closeNestedMenus();
  }

  private getSelectionFloatingPosition(rect: DOMRect): FloatingMenuPosition {
    const estimatedMenuWidth = 336;
    // Wide enough that the end buttons' tooltips still fit above them; flipped
    // to the side, they would cover the neighbouring button.
    const viewportPadding = 20;
    const preferredLeft = rect.left + rect.width / 2;
    const minLeft = viewportPadding + estimatedMenuWidth / 2;
    const maxLeft =
      window.innerWidth - viewportPadding - estimatedMenuWidth / 2;
    const left = Math.min(Math.max(preferredLeft, minLeft), maxLeft);
    const hasRoomAbove = rect.top >= 52;
    const top = hasRoomAbove ? rect.top - 48 : rect.bottom + 8;

    return {
      top,
      left,
    };
  }

  private updateSlashMenu(): void {
    // Inside a code block a slash is just a slash.
    const trigger = this.getCodeBlockAncestor() ? null : this.getSlashTrigger();
    if (!trigger) {
      if (this.slashMenuOpen()) {
        this.closeSlashMenu();
      }
      return;
    }

    this.slashMenuTriggerRange = trigger;
    this.slashMenuActiveIndex.set(0);
    const position = this.getCaretFloatingPosition();
    if (position) {
      this.slashMenuPosition.set(position);
    }
    this.slashMenuOpen.set(true);
  }

  private getSlashTrigger(): Range | null {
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
      !this.editor().nativeElement.contains(container)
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

  private isCaretAtSlashTrigger(): boolean {
    const trigger = this.slashMenuTriggerRange;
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

  private getCaretFloatingPosition(): FloatingMenuPosition | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    const range = selection.getRangeAt(0);
    let rect = range.getBoundingClientRect();

    if (rect.width === 0 && rect.height === 0) {
      const block = this.getBlockAncestor(range.startContainer);
      if (!block) {
        return null;
      }
      rect = block.getBoundingClientRect();
    }

    return {
      top: rect.bottom + 4,
      left: rect.left,
    };
  }

  private focusFirstMenuItem(containerSelector?: string): void {
    const menu = this.menuHostElement();
    const container = containerSelector
      ? menu?.querySelector(containerSelector)
      : menu;
    const item = container?.querySelector<HTMLElement>(
      this.getMenuItemSelector(),
    );
    item?.focus();
  }

  private focusMenuItem(key: string): void {
    const menu = this.menuHostElement();
    if (!menu) {
      return;
    }

    const activeContainer = this.getActiveMenuContainer(menu);
    const items = Array.from(
      activeContainer.querySelectorAll<HTMLElement>(this.getMenuItemSelector()),
    );

    if (items.length === 0) {
      return;
    }

    const activeElement = document.activeElement;
    const activeIndex =
      activeElement instanceof HTMLElement ? items.indexOf(activeElement) : -1;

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

  private getActiveMenuContainer(menu: HTMLElement): HTMLElement {
    const activeElement = document.activeElement;
    const submenu =
      activeElement instanceof HTMLElement
        ? activeElement.closest('.submenu')
        : null;
    const menubar =
      activeElement instanceof HTMLElement
        ? activeElement.closest('.editor-menubar')
        : null;

    return (submenu ?? menubar ?? menu) as HTMLElement;
  }

  /** The element the open dropdown lives in, so keyboard navigation stays
   * inside it. */
  private menuHostElement(): HTMLElement | null {
    return this.floatingMenu()?.nativeElement ?? null;
  }

  private getMenuItemSelector(): string {
    return 'button:not(:disabled):not([aria-disabled="true"])';
  }

  private refreshActiveStates(): void {
    const selection = window.getSelection();
    const isInsideEditor =
      !!selection && this.isSelectionInsideEditor(selection);

    if (!isInsideEditor) {
      this.activeStates.set({
        bold: false,
        italic: false,
        underline: false,
        strikeThrough: false,
        code: false,
        codeBlock: false,
        orderedList: false,
        unorderedList: false,
        checklist: false,
        link: false,
        table: false,
      });
      return;
    }

    const codeBlock = !!this.getCodeBlockAncestor();
    const list = this.getClosestList(this.getCurrentBlock());
    const listType = list ? this.getEffectiveListType(list) : null;
    this.activeStates.set({
      bold: !codeBlock && this.queryCommandState('bold'),
      italic: !codeBlock && this.queryCommandState('italic'),
      underline: !codeBlock && this.queryCommandState('underline'),
      strikeThrough: !codeBlock && this.queryCommandState('strikeThrough'),
      code: !!this.findInlineCode(),
      codeBlock,
      orderedList: listType === 'ol',
      unorderedList: listType === 'ul',
      checklist: listType === 'checklist',
      link: !codeBlock && !!this.findClosestLink(),
      table: !!this.getCellAncestor(),
    });
  }

  protected isInList(): boolean {
    return (
      this.isActive('orderedList') ||
      this.isActive('unorderedList') ||
      this.isActive('checklist')
    );
  }

  protected isBlockTypeDisabled(type: BlockType): boolean {
    if (this.isActive('table')) {
      // Only the current inline formatting applies inside a cell.
      return true;
    }
    return type === 'pre' && this.isInList();
  }

  private getClosestList(
    block: HTMLElement | null,
  ): HTMLUListElement | HTMLOListElement | null {
    const list = block?.closest('ul, ol');
    if (
      (list instanceof HTMLUListElement || list instanceof HTMLOListElement) &&
      this.editor().nativeElement.contains(list)
    ) {
      return list;
    }
    return null;
  }

  private getEffectiveListType(
    list: HTMLUListElement | HTMLOListElement,
  ): ListType {
    if (list instanceof HTMLOListElement) {
      return 'ol';
    }
    return list.classList.contains('task-list') ? 'checklist' : 'ul';
  }

  private captureSelection(): SelectionSnapshot | null {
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

  private applySelectionSnapshot(
    snapshot: SelectionSnapshot | null,
    fallbackBlock: HTMLElement | null,
  ): void {
    const editor = this.editor().nativeElement;
    const start = snapshot && this.toValidSelectionPoint(snapshot.start);
    const end = snapshot && this.toValidSelectionPoint(snapshot.end);
    const range = document.createRange();

    if (start) {
      range.setStart(start.container, start.offset);
      if (end) {
        range.setEnd(end.container, end.offset);
      } else {
        range.collapse(true);
      }
    } else if (fallbackBlock && editor.contains(fallbackBlock)) {
      range.selectNodeContents(fallbackBlock);
      range.collapse(true);
    } else {
      return;
    }

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    this.savedRange = range.cloneRange();
  }

  private toValidSelectionPoint(point: SelectionPoint): SelectionPoint | null {
    if (
      !point.container.isConnected ||
      !this.editor().nativeElement.contains(point.container)
    ) {
      return null;
    }

    const max =
      point.container.nodeType === Node.TEXT_NODE
        ? (point.container.textContent ?? '').length
        : point.container.childNodes.length;
    return { container: point.container, offset: Math.min(point.offset, max) };
  }

  private createListFromSelection(type: ListType): void {
    const blocks = this.getSelectedSiblingBlocks();
    const first = blocks[0];
    const parent = first?.parentNode;
    if (!first || !parent) {
      return;
    }

    const captured = this.captureSelection();
    const list = document.createElement(type === 'ol' ? 'ol' : 'ul');
    parent.insertBefore(list, first);

    let firstItem: HTMLLIElement | null = null;
    for (const block of blocks) {
      const item = document.createElement('li');
      item.append(...Array.from(block.childNodes));
      if (this.isEditorEmpty(item) && !item.querySelector('br')) {
        item.appendChild(document.createElement('br'));
      }
      list.appendChild(item);
      block.remove();
      firstItem ??= item;
    }

    if (type === 'checklist' && list instanceof HTMLUListElement) {
      this.markChecklist(list);
    }

    this.applySelectionSnapshot(captured, firstItem);
  }

  private getSelectedSiblingBlocks(): HTMLElement[] {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return [];
    }

    const range = selection.getRangeAt(0);
    const start = this.getBlockAncestor(range.startContainer);
    if (!start) {
      return [];
    }
    if (range.collapsed) {
      return [start];
    }

    const end = this.getBlockAncestor(range.endContainer);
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

  private unwrapList(
    list: HTMLUListElement | HTMLOListElement,
    caretBlock: HTMLElement | null,
  ): void {
    const parent = list.parentNode;
    if (!parent) {
      return;
    }

    const captured = this.captureSelection();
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

      if (this.isEditorEmpty(paragraph) && !paragraph.querySelector('br')) {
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
    this.applySelectionSnapshot(captured, caretParagraph ?? firstParagraph);
  }

  private convertList(
    list: HTMLUListElement | HTMLOListElement,
    type: ListType,
  ): void {
    const captured = this.captureSelection();
    const targetTag = type === 'ol' ? 'ol' : 'ul';
    let target = list;

    if (list.tagName.toLowerCase() !== targetTag) {
      const replacement = document.createElement(targetTag) as
        | HTMLUListElement
        | HTMLOListElement;
      replacement.append(...Array.from(list.childNodes));
      list.replaceWith(replacement);
      target = replacement;
    }

    if (type === 'checklist' && target instanceof HTMLUListElement) {
      this.markChecklist(target);
    } else {
      this.stripChecklistMarkup(target);
    }

    this.applySelectionSnapshot(captured, target.querySelector('li'));
  }

  private markChecklist(list: HTMLUListElement): void {
    list.classList.add('task-list');
    for (const item of Array.from(list.querySelectorAll('li'))) {
      item.classList.add('task-item');
      if (!item.hasAttribute('data-checked')) {
        item.setAttribute('data-checked', 'false');
      }
    }
  }

  private stripChecklistMarkup(list: Element): void {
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

  private normalizeChecklists(): void {
    const editor = this.editor().nativeElement;
    for (const list of Array.from(editor.querySelectorAll('ul.task-list'))) {
      for (const item of Array.from(list.querySelectorAll('li'))) {
        item.classList.add('task-item');
        if (!item.hasAttribute('data-checked') || this.isEditorEmpty(item)) {
          item.setAttribute('data-checked', 'false');
        }
      }
    }
  }

  private queryCommandState(command: string): boolean {
    try {
      return document.queryCommandState(command);
    } catch {
      return false;
    }
  }

  private isSelectionInsideEditor(selection: Selection): boolean {
    const editor = this.editor().nativeElement;
    return (
      !!selection.anchorNode &&
      !!selection.focusNode &&
      editor.contains(selection.anchorNode) &&
      editor.contains(selection.focusNode)
    );
  }

  private applyPartialBlockType(type: BlockType): boolean {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      return false;
    }

    const range = selection.getRangeAt(0);
    const startBlock = this.getBlockAncestor(range.startContainer);
    const endBlock = this.getBlockAncestor(range.endContainer);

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

    if (this.selectionCoversWholeBlock(range, startBlock)) {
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

    this.insertFragmentBlock(parent, startBlock, originalType, beforeFragment);
    const selectedBlock = this.insertFragmentBlock(
      parent,
      startBlock,
      type,
      selectedFragment,
    );
    this.insertFragmentBlock(parent, startBlock, originalType, afterFragment);
    startBlock.remove();

    this.selectNodeContents(selectedBlock);
    return true;
  }

  private getBlockAncestor(node: Node): HTMLElement | null {
    let current: Node | null = node;
    while (current && current !== this.editor().nativeElement) {
      if (
        current instanceof HTMLElement &&
        /^(P|H1|H2|H3|H4|LI|PRE|TD|TH)$/.test(current.tagName)
      ) {
        return current;
      }
      current = current.parentNode;
    }

    return null;
  }

  private selectionCoversWholeBlock(range: Range, block: HTMLElement): boolean {
    const blockRange = document.createRange();
    blockRange.selectNodeContents(block);

    return (
      range.compareBoundaryPoints(Range.START_TO_START, blockRange) <= 0 &&
      range.compareBoundaryPoints(Range.END_TO_END, blockRange) >= 0
    );
  }

  private insertFragmentBlock(
    parent: Node,
    referenceNode: Node,
    type: BlockType,
    fragment: DocumentFragment,
  ): HTMLElement {
    const block = document.createElement(type);
    block.appendChild(fragment);

    if (!this.isEditorEmpty(block)) {
      parent.insertBefore(block, referenceNode);
    }

    return block;
  }

  private selectNodeContents(node: Node): void {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    this.savedRange = range.cloneRange();
  }

  private updateActiveBlock(): void {
    const block = this.getCurrentBlock();
    const tagName = block?.tagName.toLowerCase() as BlockType | undefined;
    const type = this.textTypes.find((item) => item.value === tagName);
    this.activeBlockLabel.set(type?.label ?? 'Regular text');
  }

  private getCurrentBlock(): HTMLElement | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    let node: Node | null = selection.getRangeAt(0).startContainer;
    while (node && node !== this.editor().nativeElement) {
      if (
        node instanceof HTMLElement &&
        /^(P|H1|H2|H3|H4|LI|PRE|TD|TH)$/.test(node.tagName)
      ) {
        return node;
      }
      node = node.parentNode;
    }

    return null;
  }

  private findClosestLink(): HTMLAnchorElement | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    const parent =
      selection.anchorNode instanceof HTMLElement
        ? selection.anchorNode
        : selection.anchorNode?.parentElement;
    return parent?.closest('a') ?? null;
  }

  private groupSlashCommands(): readonly SlashGroup[] {
    const groups: {
      label: string;
      items: { command: SlashCommand; index: number }[];
    }[] = [];

    this.slashCommands.forEach((command, index) => {
      let group = groups.find((candidate) => candidate.label === command.group);
      if (!group) {
        group = { label: command.group, items: [] };
        groups.push(group);
      }
      group.items.push({ command, index });
    });

    return groups;
  }

  private getCodeBlockAncestor(node?: Node): HTMLElement | null {
    const editor = this.getEditorElement();
    const start = node ?? window.getSelection()?.anchorNode ?? null;
    if (!editor || !start) {
      return null;
    }

    const element =
      start instanceof HTMLElement ? start : (start.parentElement ?? null);
    const pre = element?.closest<HTMLElement>('pre') ?? null;
    return pre && editor.contains(pre) ? pre : null;
  }

  private getCodeElement(pre: HTMLElement): HTMLElement | null {
    const code = pre.querySelector('code');
    if (code) {
      return code;
    }

    // Defensive: a browser edit may have dissolved the wrapper.
    const restored = document.createElement('code');
    restored.appendChild(document.createTextNode(pre.textContent ?? ''));
    pre.replaceChildren(restored);
    return restored;
  }

  private getCodeOffset(
    code: Element,
    container: Node,
    offset: number,
  ): number {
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
  private writeCodeText(code: Element, text: string, caret: number): void {
    const guarded = text.endsWith('\n') ? text : `${text}\n`;
    const node = document.createTextNode(guarded);
    code.replaceChildren(node);

    const range = document.createRange();
    range.setStart(node, Math.min(Math.max(caret, 0), guarded.length));
    range.collapse(true);
    this.applyRange(range);
  }

  private outdentCodeLine(code: Element, text: string, caret: number): void {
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

    this.writeCodeText(
      code,
      text.slice(0, lineStart) + text.slice(lineStart + removed),
      Math.max(caret - removed, lineStart),
    );
  }

  private toCodeBlock(): boolean {
    const blocks = this.getSelectedSiblingBlocks();
    const first = blocks[0];
    const parent = first?.parentNode;
    if (!first || !parent || first.closest('li')) {
      return false;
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

    this.writeCodeText(code, text, text.length);
    return true;
  }

  private fromCodeBlock(pre: HTMLElement, type: BlockType): void {
    const parent = pre.parentNode;
    if (!parent) {
      return;
    }

    const tag = type === 'pre' ? 'p' : type;
    const text = (this.getCodeElement(pre)?.textContent ?? '').replace(
      /\n$/,
      '',
    );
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
      this.placeCaretIn(firstBlock);
    }
  }

  private exitCodeBlock(pre: HTMLElement, text: string): void {
    if (text.length === 0) {
      this.replaceCodeBlockWithParagraph(pre);
      return;
    }

    const code = this.getCodeElement(pre);
    code?.replaceChildren(document.createTextNode(`${text}\n`));

    const next = pre.nextElementSibling;
    if (next instanceof HTMLParagraphElement && this.isEditorEmpty(next)) {
      this.placeCaretIn(next);
      return;
    }

    const paragraph = this.createEmptyParagraph();
    pre.after(paragraph);
    this.placeCaretIn(paragraph);
  }

  private replaceCodeBlockWithParagraph(pre: HTMLElement): void {
    const paragraph = this.createEmptyParagraph();
    pre.replaceWith(paragraph);
    this.placeCaretIn(paragraph);
  }

  private normalizeCodeBlock(pre: HTMLPreElement, mode: NormalizeMode): void {
    pre.className = CODE_BLOCK_CLASS;
    pre.removeAttribute('style');

    const text = (pre.textContent ?? '').replace(/\n+$/, '');
    const code = document.createElement('code');
    code.appendChild(
      document.createTextNode(mode === 'editing' ? `${text}\n` : text),
    );
    pre.replaceChildren(code);
  }

  private normalizeTable(
    table: HTMLTableElement,
    mode: NormalizeMode,
  ): boolean {
    this.unwrapNestedTables(table);

    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length === 0) {
      return false;
    }

    const grid = rows.map((row) =>
      Array.from(row.children).filter(
        (cell): cell is HTMLTableCellElement =>
          cell instanceof HTMLTableCellElement,
      ),
    );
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
        row.appendChild(this.normalizeTableCell(cells[column], isHeader));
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

  private normalizeTableCell(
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

    this.seedEmptyCell(cell);
    return cell;
  }

  private unwrapNestedTables(table: HTMLTableElement): void {
    for (const nested of Array.from(table.querySelectorAll('table'))) {
      nested.replaceWith(document.createTextNode(nested.textContent ?? ''));
    }
  }

  private seedEmptyCell(cell: HTMLTableCellElement): void {
    if (cell.childNodes.length === 0) {
      cell.appendChild(document.createElement('br'));
    }
  }

  private normalizeTablesInPlace(): void {
    const editor = this.editor().nativeElement;

    for (const table of Array.from(
      editor.querySelectorAll<HTMLTableElement>(':scope > table'),
    )) {
      table.classList.add(TABLE_CLASS);
      table.removeAttribute('style');
      table.removeAttribute('width');
      table.removeAttribute('border');
      table.removeAttribute('cellpadding');
      table.removeAttribute('cellspacing');
      this.unwrapNestedTables(table);

      const rows = Array.from(table.querySelectorAll('tr'));
      const columns = rows.reduce(
        (widest, row) => Math.max(widest, this.getRowCells(row).length),
        0,
      );

      for (const row of rows) {
        const cells = this.getRowCells(row);
        for (const cell of cells) {
          cell.removeAttribute('style');
          cell.removeAttribute('width');
          this.seedEmptyCell(cell);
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

  private ensureTrailingEscapeBlock(): void {
    const editor = this.editor().nativeElement;
    if (this.needsTrailingEscapeBlock(editor)) {
      editor.appendChild(this.createEmptyParagraph());
    }
  }

  private getRowCells(row: HTMLTableRowElement): HTMLTableCellElement[] {
    return Array.from(row.children).filter(
      (cell): cell is HTMLTableCellElement =>
        cell instanceof HTMLTableCellElement,
    );
  }

  private toggleInlineCode(): void {
    const existing = this.findInlineCode();
    if (existing) {
      this.unwrapInline(existing);
      return;
    }

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      return;
    }

    const range = selection.getRangeAt(0);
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

    this.selectNodeContents(code);
  }

  private findInlineCode(): HTMLElement | null {
    const editor = this.getEditorElement();
    const code = this.getSelectionElement()?.closest('code') ?? null;
    if (!editor || !code || code.closest('pre')) {
      return null;
    }

    return editor.contains(code) ? (code as HTMLElement) : null;
  }

  private unwrapInline(element: HTMLElement): void {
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
    this.applyRange(range);
  }

  private getSelectionElement(): HTMLElement | null {
    const node = window.getSelection()?.anchorNode ?? null;
    if (!node) {
      return null;
    }

    return node instanceof HTMLElement ? node : (node.parentElement ?? null);
  }

  /** `placeCaretIn`, but also remembered for `refocusEditor` — the caret set
   * here does not survive if an overlay control currently holds focus. */
  private moveCaretTo(node: Node): void {
    this.pendingCaretPath = this.getNodePath(node);
    this.placeCaretIn(node);
  }

  private getNodePath(node: Node): number[] | null {
    const editor = this.getEditorElement();
    if (!editor || !editor.contains(node)) {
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

  private resolveNodePath(path: readonly number[]): Node | null {
    let node: Node | null = this.getEditorElement();
    for (const index of path) {
      node = node?.childNodes[index] ?? null;
      if (!node) {
        return null;
      }
    }
    return node;
  }

  private placeCaretIn(node: Node): void {
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(true);
    this.applyRange(range);
  }

  private applyRange(range: Range): void {
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    this.savedRange = range.cloneRange();
  }

  private syncOverlays(): void {
    this.syncCopyButton();
    this.syncTableControls();
  }

  private syncTableControls(): void {
    this.caretCell = this.getCellAncestor();
    const target = this.hoveredCell ?? this.caretCell;

    if (!this.tableMenuOpen() && target !== this.tableTarget) {
      this.tableTarget = target;
    }

    const table = this.getTargetTable();
    const shell = this.getEditorShellElement();
    if (!table || !shell) {
      this.tableControlPositions.set(null);
      return;
    }

    const rect = table.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    const top = rect.top - shellRect.top;
    const left = rect.left - shellRect.left;

    this.tableControlPositions.set({
      addRow: { top: top + rect.height, left: left + rect.width / 2 },
      addColumn: { top: top + rect.height / 2, left: left + rect.width },
      menu: { top: top - 30, left: left + rect.width },
    });
  }

  /**
   * Positions the copy button over whichever code block the pointer or the
   * caret is in. The button lives outside the contenteditable surface so it
   * never ends up in the serialized value.
   */
  private syncCopyButton(): void {
    this.caretCodeBlock = this.getCodeBlockAncestor();
    const target = this.hoveredCodeBlock ?? this.caretCodeBlock;

    if (target !== this.copyTarget) {
      this.copyTarget = target;
      this.clearCopyResetTimer();
      this.codeCopied.set(false);
    }

    const shell = this.getEditorShellElement();
    if (!target || !target.isConnected || !shell) {
      this.copyButtonPosition.set(null);
      return;
    }

    const blockRect = target.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();
    this.copyButtonPosition.set({
      top: blockRect.top - shellRect.top + 6,
      left: blockRect.right - shellRect.left - 6,
    });
  }

  private clearCopyResetTimer(): void {
    if (this.copyResetTimer !== null) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
  }

  private getEditorShellElement(): HTMLDivElement | null {
    try {
      return this.editorShell().nativeElement;
    } catch {
      return null;
    }
  }

  private closeMenus(): void {
    this.hideSelectionMenu();
    this.closeSlashMenu();
    this.tableMenuOpen.set(false);
  }

  private closeSlashMenu(): void {
    this.slashMenuOpen.set(false);
    this.slashMenuTriggerRange = null;
    this.tableSizePickerOpen.set(false);
  }

  private scrollActiveSlashItemIntoView(): void {
    const items =
      this.slashMenu()?.nativeElement.querySelectorAll<HTMLElement>(
        '.slash-menu-item',
      );
    items?.[this.slashMenuActiveIndex()]?.scrollIntoView({ block: 'nearest' });
  }

  private refocusEditor(): void {
    const editor = this.editor().nativeElement;
    const path = this.pendingCaretPath;

    const apply = () => {
      editor.focus();
      const target = path ? this.resolveNodePath(path) : null;
      if (target) {
        this.placeCaretIn(target);
      } else {
        this.restoreSelection();
      }
    };

    apply();
    setTimeout(() => {
      apply();
      this.pendingCaretPath = null;
    });
  }

  /** The input holds the document selection; give the highlight back first. */
  private leaveLinkInput(): void {
    if (this.linkMenuOpen()) {
      this.restoreSelection();
    }
  }

  private isFocusInBubble(): boolean {
    const bubble = this.floatingMenu()?.nativeElement;
    return !!bubble?.contains(document.activeElement);
  }

  private returnToSelection(): void {
    // Selection first: the editor's focus handler records whatever is selected.
    this.restoreSelection();
    this.focusEditor();
  }

  private focusEditor(): void {
    const editor = this.editor().nativeElement;
    editor.focus();

    setTimeout(() => {
      if (document.activeElement === document.body) {
        editor.focus();
        this.restoreSelection();
      }
    });
  }

  private clearEmptyEditor(event?: Event): void {
    const editor = this.editor().nativeElement;
    const isBlank = this.isEditorVisuallyBlank(editor);
    this.contentEmpty.set(isBlank);

    // Picking a heading on a blank page is an input too; only deleting may
    // take the heading away again.
    const keepsHeading =
      editor.querySelector('h1, h2, h3, h4') !== null &&
      !(event instanceof InputEvent && event.inputType.startsWith('delete'));

    if (isBlank && !keepsHeading && editor.innerHTML !== EMPTY_EDITOR_HTML) {
      editor.innerHTML = EMPTY_EDITOR_HTML;
    }
  }

  private getNormalizedHtml(): string {
    const editor = this.editor().nativeElement;
    const isEmpty = this.isEditorEmpty(editor);
    this.contentEmpty.set(this.isEditorVisuallyBlank(editor));

    if (isEmpty) {
      return '';
    }

    const clone = editor.cloneNode(true) as HTMLDivElement;
    const normalized = this.normalizeTopLevelNodes(clone, 'output');

    // Blank lines between blocks are spacing and are kept. Ones at the very end
    // are not, and one is added there to type past a table or code block.
    let last = normalized.lastElementChild;
    while (last instanceof HTMLParagraphElement && this.isEditorEmpty(last)) {
      last.remove();
      last = normalized.lastElementChild;
    }

    return `<div class="editor">${normalized.innerHTML}</div>`;
  }

  private getEditableHtmlFromValue(value: string): string {
    const template = document.createElement('template');
    template.innerHTML = value.trim();
    const wrappedEditor = template.content.querySelector('div.editor');
    const editable = document.createElement('div');

    if (wrappedEditor) {
      editable.innerHTML = wrappedEditor.innerHTML;
    } else {
      editable.innerHTML = value;
    }

    return this.normalizeTopLevelNodes(editable, 'editing').innerHTML;
  }

  private normalizeTopLevelNodes(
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

      if (!this.isEditorEmpty(paragraph)) {
        normalized.appendChild(paragraph);
      }

      paragraph = document.createElement('p');
      hasParagraphContent = false;
    };

    for (const node of Array.from(source.childNodes)) {
      if (this.isIgnorableNode(node)) {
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

      if (node instanceof HTMLElement && this.isBlockElement(node)) {
        flushParagraph();
        this.appendNormalizedBlock(normalized, node, mode);
        continue;
      }

      if (node instanceof HTMLDivElement) {
        flushParagraph();
        // `<div><br></div>` is how a pasted or browser-made blank line looks.
        const isBlankLine = node.innerHTML === '<br>';
        if (isBlankLine || (mode === 'editing' && this.isEditorEmpty(node))) {
          normalized.appendChild(this.createEmptyParagraph());
          continue;
        }

        const nested = this.normalizeTopLevelNodes(node, mode);
        normalized.append(...Array.from(nested.childNodes));
        continue;
      }

      getParagraph().appendChild(node);
    }

    flushParagraph();

    if (mode === 'editing' && normalized.childNodes.length === 0) {
      normalized.appendChild(this.createEmptyParagraph());
    }

    if (mode === 'editing' && this.needsTrailingEscapeBlock(normalized)) {
      normalized.appendChild(this.createEmptyParagraph());
    }

    return normalized;
  }

  private needsTrailingEscapeBlock(container: HTMLElement): boolean {
    const last = container.lastElementChild;
    return !!last && /^(TABLE|PRE)$/.test(last.tagName);
  }

  private appendNormalizedBlock(
    parent: HTMLElement,
    block: HTMLElement,
    mode: NormalizeMode,
  ): void {
    if (block instanceof HTMLPreElement) {
      this.normalizeCodeBlock(block, mode);
      parent.appendChild(block);
      return;
    }

    if (block instanceof HTMLTableElement) {
      if (this.normalizeTable(block, mode)) {
        parent.appendChild(block);
      }
      return;
    }

    if (
      block instanceof HTMLUListElement ||
      block instanceof HTMLOListElement
    ) {
      if (mode === 'output') {
        this.removeEmptyListItems(block);
      }

      if (block.querySelector('li')) {
        parent.appendChild(block);
      }
      return;
    }

    if (this.hasBlockChildren(block)) {
      this.flattenMixedBlock(parent, block, mode);
      return;
    }

    if (!this.isEditorEmpty(block)) {
      parent.appendChild(block);
      return;
    }

    // An empty paragraph is a blank line the writer left, so it is saved too.
    if (mode === 'editing' || block instanceof HTMLParagraphElement) {
      parent.appendChild(this.createEmptyParagraph());
    }
  }

  private hasBlockChildren(block: HTMLElement): boolean {
    return Array.from(block.children).some(
      (child) =>
        child instanceof HTMLElement &&
        (this.isBlockElement(child) || child instanceof HTMLDivElement),
    );
  }

  private flattenMixedBlock(
    parent: HTMLElement,
    block: HTMLElement,
    mode: NormalizeMode,
  ): void {
    const tag = block.tagName.toLowerCase();
    let run = document.createElement(tag);

    const flushRun = () => {
      if (!this.isEditorEmpty(run)) {
        parent.appendChild(run);
      }
      run = document.createElement(tag);
    };

    for (const child of Array.from(block.childNodes)) {
      if (child instanceof HTMLDivElement) {
        flushRun();
        const nested = this.normalizeTopLevelNodes(child, mode);
        parent.append(...Array.from(nested.childNodes));
        continue;
      }
      if (child instanceof HTMLElement && this.isBlockElement(child)) {
        flushRun();
        this.appendNormalizedBlock(parent, child, mode);
        continue;
      }
      run.appendChild(child);
    }

    flushRun();
  }

  private createEmptyParagraph(): HTMLParagraphElement {
    const paragraph = document.createElement('p');
    paragraph.appendChild(document.createElement('br'));
    return paragraph;
  }

  private removeEmptyListItems(
    list: HTMLUListElement | HTMLOListElement,
  ): void {
    for (const item of Array.from(list.querySelectorAll('li'))) {
      if (this.isEditorEmpty(item)) {
        item.remove();
      }
    }
  }

  private isBlockElement(element: HTMLElement): boolean {
    return /^(P|H1|H2|H3|H4|UL|OL|PRE|TABLE)$/.test(element.tagName);
  }

  private isIgnorableNode(node: Node): boolean {
    return (
      node instanceof HTMLBRElement &&
      !node.nextSibling &&
      !node.previousSibling
    );
  }

  private isEditorEmpty(element: HTMLElement): boolean {
    const hasText = (element.textContent ?? '').trim().length > 0;
    const hasMedia =
      element.querySelector('img, video, iframe, svg, canvas, pre, table') !==
      null;

    return !hasText && !hasMedia;
  }

  private isEditorVisuallyBlank(element: HTMLElement): boolean {
    return (
      this.isEditorEmpty(element) &&
      element.querySelector('ul, ol, pre, table') === null
    );
  }

  private getEditorElement(): HTMLDivElement | null {
    try {
      return this.editor().nativeElement;
    } catch {
      return null;
    }
  }

  private anyMenuOpen(): boolean {
    return (
      this.selectionMenuOpen() ||
      this.textMenuOpen() ||
      this.listMenuOpen() ||
      this.linkMenuOpen() ||
      this.slashMenuOpen() ||
      this.tableMenuOpen()
    );
  }

  blurEditor(): void {
    this.getEditorElement()?.blur();
  }

  clear(): void {
    const editor = this.getEditorElement();
    if (!editor) return;

    const wasFocused = editor === document.activeElement;

    this.closeMenus();
    this.hoveredCodeBlock = null;
    this.clearTableTargets();
    editor.innerHTML = EMPTY_EDITOR_HTML;
    this.contentEmpty.set(true);

    if (wasFocused) {
      const range = document.createRange();
      range.selectNodeContents(editor.firstChild ?? editor);
      range.collapse(true);

      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      this.savedRange = range.cloneRange();
    }

    this.emitHtml();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.syncOverlays();
  }
}
