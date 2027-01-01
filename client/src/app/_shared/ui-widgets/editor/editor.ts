import { Clipboard } from '@angular/cdk/clipboard';
import {
  AfterViewInit,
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
import {
  ActiveStates,
  NO_ACTIVE_STATES,
  readActiveStates,
} from './active-states';
import { CodeBlocks } from './code-blocks';
import { CodeCopy } from './code-copy';
import {
  createMention,
  EMPTY_EDITOR_HTML,
  isEmptyElement,
  isVisuallyBlank,
  normalizeWhileTyping,
  toEditableHtml,
  toStoredHtml,
} from './editor-html';
import {
  BlockType,
  EditorCommand,
  LIST_TYPES,
  ListType,
  Position,
  SlashCommand,
  SlashGroup,
  TEXT_TYPES,
} from './editor-options';
import { EditorSelection } from './editor-selection';
import {
  caretMenuPosition,
  focusFirstMenuItem,
  focusMenuItem,
  MENU_NAVIGATION_KEYS,
  toolbarPosition,
} from './floating-menu';
import { toggleList, toggleTaskAt } from './lists';
import { findSlashTrigger, groupSlashCommands, SlashMenu } from './slash-menu';
import { TableSizePicker } from './table-size-picker';
import { EditorTables } from './tables';
import { splitBlockType, toggleInlineCode } from './text-formatting';

export abstract class ExternalSlashMenu {
  abstract isOpen(): boolean;
  abstract dismiss(): void;
}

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
  readonly label = input<string | null>(null);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);

  readonly htmlChange = output<string>();
  readonly blurred = output<FocusEvent>();

  private readonly editorShell =
    viewChild.required<ElementRef<HTMLDivElement>>('editorShell');
  private readonly editor =
    viewChild.required<ElementRef<HTMLDivElement>>('editor');
  private readonly floatingMenu =
    viewChild<ElementRef<HTMLDivElement>>('floatingMenu');
  private readonly linkInput =
    viewChild<ElementRef<HTMLInputElement>>('linkInput');
  private readonly slashList =
    viewChild<ElementRef<HTMLDivElement>>('slashMenu');
  private readonly externalSlashMenu = contentChild(ExternalSlashMenu);
  private readonly clipboard = inject(Clipboard);

  private readonly element = () => this.editor().nativeElement;
  private readonly selection = new EditorSelection(this.element);
  private readonly codeBlocks = new CodeBlocks(
    this.element,
    this.selection,
    () => this.afterEdit(),
  );
  protected readonly codeCopy = new CodeCopy(
    this.clipboard,
    () => this.getShellElement(),
    this.selection,
  );
  protected readonly tables = new EditorTables(
    this.element,
    () => this.getShellElement(),
    this.selection,
    () => this.afterEdit(),
  );
  protected readonly sizePicker = new TableSizePicker();
  protected readonly slash = new SlashMenu();

  protected readonly selectionMenuOpen = signal(false);
  protected readonly textMenuOpen = signal(false);
  protected readonly listMenuOpen = signal(false);
  protected readonly linkMenuOpen = signal(false);
  protected readonly linkUrl = signal('');
  protected readonly contentEmpty = signal(true);
  protected readonly floatingPosition = signal<Position>({ top: 0, left: 0 });
  protected readonly activeBlockLabel = signal('Regular text');
  protected readonly activeStates = signal<ActiveStates>(NO_ACTIVE_STATES);

  protected readonly activeBlockIcon = computed(
    () =>
      TEXT_TYPES.find((type) => type.label === this.activeBlockLabel())?.icon ??
      'lucideALargeSmall',
  );
  protected readonly showInvalid = computed(
    () => this.invalid() && (this.dirty() || this.touched()),
  );

  protected readonly shortcutPrefix = isApplePlatform() ? '⌘' : 'Ctrl+';
  protected readonly textTypes = TEXT_TYPES;
  protected readonly listTypes = LIST_TYPES;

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
      apply: () => this.sizePicker.show(),
    },
  ];

  readonly slashGroups: readonly SlashGroup[] = groupSlashCommands(
    this.slashCommands,
  );

  private destroyed = false;

  private readonly onSelectionChange = () => {
    // The link input takes the document selection with it. The bubble has to
    // keep describing the text it was opened for.
    if (this.isFocusInBubble()) {
      return;
    }

    this.selection.save();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.updateSelectionMenu();
    this.syncOverlays();
  };

  private readonly onDocumentPointerDown = (event: Event) => {
    if (!this.tables.menuOpen()) {
      return;
    }

    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('.table-menu-trigger') !== null
    ) {
      return;
    }

    this.tables.menuOpen.set(false);
  };

  private readonly syncContent = effect(() => {
    const value = toEditableHtml(this.value());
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
      this.contentEmpty.set(isEmptyElement(editor));

      this.codeCopy.reset();
      this.tables.clearTargets();
    }
  });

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
    this.codeCopy.clearResetTimer();
  }

  protected onEditorInput(event?: Event): void {
    this.clearEmptyEditor(event);
    normalizeWhileTyping(this.element());
    this.selection.save();
    this.emitHtml();
    this.updateActiveBlock();
    this.refreshActiveStates();
    if (!this.externalSlashMenu()) {
      this.updateSlashMenu();
    }
    this.syncOverlays();
  }

  protected onEditorKeydown(event: KeyboardEvent): void {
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

    if (this.tables.menuOpen()) {
      this.tables.menuOpen.set(false);
    }

    if (
      this.slash.open() &&
      this.sizePicker.open() &&
      this.handleSizePickerKeydown(event)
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

    if (this.slash.open() && this.handleSlashMenuKeydown(event)) {
      return;
    }

    const cell = this.selection.cellAncestor();
    if (cell && this.tables.handleKeydown(event, cell)) {
      return;
    }

    const codeBlock = this.selection.codeBlockAncestor();
    if (codeBlock && this.codeBlocks.handleKeydown(event, codeBlock)) {
      return;
    }

    this.handleShortcut(event);
  }

  protected onEditorPaste(event: ClipboardEvent): void {
    this.codeBlocks.handlePaste(event);
  }

  /**
   * Only the editable surface reports hover. The copy button is a sibling
   * overlay, so moving the pointer onto it fires nothing here and the target
   * stays put — and leaving the shell entirely is handled in CSS
   * (`.editor-shell:hover`), which avoids a mouseleave that would yank the
   * button away before it could be clicked.
   */
  protected onEditorMouseOver(event: MouseEvent): void {
    this.codeCopy.hover(event.target);
    if (!this.disabled()) this.tables.hover(event.target);
    this.syncOverlays();
  }

  protected onEditorSelectionChange(): void {
    this.selection.save();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.updateSelectionMenu();
    this.syncOverlays();

    if (
      this.slash.open() &&
      !this.sizePicker.open() &&
      !this.slash.isCaretAtTrigger()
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
    if (!this.disabled() && toggleTaskAt(event)) {
      this.emitHtml();
    }
  }

  protected keepCaret(event: MouseEvent): void {
    event.preventDefault();
  }

  surface(): HTMLElement {
    return this.editor().nativeElement;
  }

  runSlashCommand(command: SlashCommand, range: Range): void {
    this.slash.trigger = range;
    this.applySlashCommand(command);

    if (this.sizePicker.open()) {
      this.slash.show(caretMenuPosition(this.selection));
      this.emitHtml();
    }
  }

  insertMention(userId: string, name: string, range: Range): void {
    const after = range.endContainer.textContent?.[range.endOffset] ?? '';
    const space = /\s/.test(after) ? '' : '&nbsp;';

    this.selection.apply(range);
    // execCommand, so that undo takes the mention back in one step.
    document.execCommand(
      'insertHTML',
      false,
      createMention(userId, name).outerHTML + space,
    );

    // Chrome copies the editor's own font size onto what it inserts, which in a
    // heading is too small.
    for (const styled of this.element().querySelectorAll('[style]')) {
      styled.removeAttribute('style');
    }
    this.afterEdit();
  }

  protected applySlashCommand(command: SlashCommand): void {
    const range = this.slash.trigger;
    if (!range) {
      this.closeSlashMenu();
      return;
    }

    const block = this.selection.blockAncestor(range.startContainer);
    range.deleteContents();

    const newRange = document.createRange();
    if (block && isEmptyElement(block)) {
      block.replaceChildren(document.createElement('br'));
      newRange.selectNodeContents(block);
    } else {
      newRange.setStart(range.startContainer, range.startOffset);
    }
    newRange.collapse(true);
    this.selection.apply(newRange);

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
    this.selection.restore();

    // Inline marks are meaningless inside a code block, and execCommand would
    // happily inject <b>/<i> into the source text.
    if (this.selection.codeBlockAncestor()) {
      return;
    }

    if (command === 'code') {
      toggleInlineCode(this.selection);
    } else {
      document.execCommand(command);
    }

    this.afterFormatting();
  }

  protected setBlockType(type: BlockType): void {
    this.selection.restore();

    if (this.selection.cellAncestor()) {
      this.textMenuOpen.set(false);
      this.returnToSelection();
      return;
    }

    const codeBlock = this.selection.codeBlockAncestor();
    if (type === 'pre') {
      if (codeBlock) {
        this.codeBlocks.toTextBlocks(codeBlock, 'p');
      } else {
        this.codeBlocks.wrapSelection();
      }
    } else if (codeBlock) {
      this.codeBlocks.toTextBlocks(codeBlock, type);
    } else if (!splitBlockType(this.selection, type)) {
      document.execCommand('formatBlock', false, type);
    }

    this.textMenuOpen.set(false);
    this.afterFormatting();
  }

  protected setListType(type: ListType): void {
    this.selection.restore();

    if (this.selection.codeBlockAncestor() || this.selection.cellAncestor()) {
      this.listMenuOpen.set(false);
      this.returnToSelection();
      return;
    }

    toggleList(this.selection, type);

    this.listMenuOpen.set(false);
    this.afterFormatting();
  }

  protected confirmTableSize(): void {
    const rows = this.sizePicker.rows();
    const columns = this.sizePicker.columns();
    this.closeSlashMenu();
    this.tables.insert(rows, columns);
  }

  protected createLink(): void {
    if (this.selection.codeBlockAncestor()) {
      return;
    }

    const wasOpen = this.linkMenuOpen();

    const currentLink = this.selection.closestLink();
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
    this.selection.restore();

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

    if (inInput || !MENU_NAVIGATION_KEYS.includes(event.key)) {
      return;
    }

    event.preventDefault();
    focusMenuItem(this.menuHostElement(), event.key);
  }

  protected toggleTextMenu(): void {
    const wasOpen = this.textMenuOpen();
    this.leaveLinkInput();
    this.textMenuOpen.set(!wasOpen);
    this.listMenuOpen.set(false);
    this.linkMenuOpen.set(false);

    if (this.textMenuOpen()) {
      setTimeout(() =>
        focusFirstMenuItem(this.menuHostElement(), '.text-submenu'),
      );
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
      setTimeout(() =>
        focusFirstMenuItem(this.menuHostElement(), '.list-submenu'),
      );
    } else {
      this.returnToSelection();
    }
  }

  protected isActive(action: keyof ActiveStates): boolean {
    return this.activeStates()[action];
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
      return true;
    }
    return type === 'pre' && this.isInList();
  }

  blurEditor(): void {
    this.getEditorElement()?.blur();
  }

  /** Focuses with the caret after whatever is already written. */
  focusAtEnd(): void {
    let node: Node = this.editor().nativeElement;
    // Down to the last text, or to the line that a <br> is holding open.
    while (node.lastChild && node.lastChild.nodeName !== 'BR') {
      node = node.lastChild;
    }

    const range = document.createRange();
    if (node.lastChild) {
      range.setStartBefore(node.lastChild);
    } else {
      range.setStart(node, node.textContent?.length ?? 0);
    }
    range.collapse(true);

    // Selection first: the editor's focus handler records whatever is selected.
    this.selection.apply(range);
    this.focusEditor();
  }

  clear(): void {
    const editor = this.getEditorElement();
    if (!editor) return;

    const wasFocused = editor === document.activeElement;

    this.closeMenus();
    this.codeCopy.unhover();
    this.tables.clearTargets();
    editor.innerHTML = EMPTY_EDITOR_HTML;
    this.contentEmpty.set(true);

    if (wasFocused) {
      const range = document.createRange();
      range.selectNodeContents(editor.firstChild ?? editor);
      range.collapse(true);
      this.selection.apply(range);
    }

    this.emitHtml();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.syncOverlays();
  }

  private handleShortcut(event: KeyboardEvent): void {
    if (!(event.metaKey || event.ctrlKey) || event.shiftKey) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === 'b' || key === 'i' || key === 'u') {
      event.preventDefault();
      this.runCommand(
        key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline',
      );
    } else if (key === 'e') {
      event.preventDefault();
      this.runCommand('code');
    }
  }

  /** Returns true when the event was consumed. */
  private handleSlashMenuKeydown(event: KeyboardEvent): boolean {
    const count = this.slashCommands.length;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.slash.step(event.key === 'ArrowDown' ? 1 : -1, count);
      this.scrollActiveSlashItemIntoView();
      return true;
    }

    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      this.applySlashCommand(this.slashCommands[this.slash.activeIndex()]);
      return true;
    }

    return false;
  }

  /** Returns true when the event was consumed. */
  private handleSizePickerKeydown(event: KeyboardEvent): boolean {
    if (!this.sizePicker.handleArrow(event.key)) {
      if (event.key === 'Enter' || event.key === 'Tab') {
        this.confirmTableSize();
      } else if (event.key !== 'Escape') {
        return false;
      } else if (this.externalSlashMenu()) {
        this.closeSlashMenu();
      } else {
        this.sizePicker.open.set(false);
      }
    }

    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  private updateSlashMenu(): void {
    const trigger = this.selection.codeBlockAncestor()
      ? null
      : findSlashTrigger(this.element());
    if (!trigger) {
      if (this.slash.open()) {
        this.closeSlashMenu();
      }
      return;
    }

    this.slash.trigger = trigger;
    this.slash.activeIndex.set(0);
    this.slash.show(caretMenuPosition(this.selection));
  }

  private closeSlashMenu(): void {
    this.slash.close();
    this.sizePicker.open.set(false);
  }

  private scrollActiveSlashItemIntoView(): void {
    const items =
      this.slashList()?.nativeElement.querySelectorAll<HTMLElement>(
        '.slash-menu-item',
      );
    items?.[this.slash.activeIndex()]?.scrollIntoView({ block: 'nearest' });
  }

  private afterFormatting(): void {
    this.afterEdit();
    // Not `closeMenus`: taking the toolbar down only for the selection to bring
    // it straight back is a visible flicker.
    this.closeNestedMenus();
    this.closeSlashMenu();
    this.tables.menuOpen.set(false);
    this.focusEditor();
    this.updateSelectionMenu();
  }

  private afterEdit(): void {
    this.emitHtml();
    this.selection.save();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.syncOverlays();
  }

  private emitHtml(): void {
    const editor = this.editor().nativeElement;
    this.contentEmpty.set(isVisuallyBlank(editor));

    const html = toStoredHtml(editor);
    this.value.set(html);
    this.htmlChange.emit(html);
  }

  private updateSelectionMenu(): void {
    const selection = window.getSelection();
    if (
      this.disabled() ||
      !selection ||
      selection.rangeCount === 0 ||
      selection.isCollapsed
    ) {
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

    this.floatingPosition.set(toolbarPosition(rect));
    this.selectionMenuOpen.set(true);
  }

  private hideSelectionMenu(): void {
    this.selectionMenuOpen.set(false);
    this.closeNestedMenus();
  }

  private closeNestedMenus(): void {
    this.textMenuOpen.set(false);
    this.listMenuOpen.set(false);
    this.linkMenuOpen.set(false);
  }

  private closeMenus(): void {
    this.hideSelectionMenu();
    this.closeSlashMenu();
    this.tables.menuOpen.set(false);
  }

  private anyMenuOpen(): boolean {
    return (
      this.selectionMenuOpen() ||
      this.textMenuOpen() ||
      this.listMenuOpen() ||
      this.linkMenuOpen() ||
      this.slash.open() ||
      this.tables.menuOpen()
    );
  }

  private refreshActiveStates(): void {
    this.activeStates.set(readActiveStates(this.selection));
  }

  private updateActiveBlock(): void {
    const tagName = this.selection.currentBlock()?.tagName.toLowerCase();
    const type = TEXT_TYPES.find((item) => item.value === tagName);
    this.activeBlockLabel.set(type?.label ?? 'Regular text');
  }

  private syncOverlays(): void {
    this.codeCopy.sync();
    this.tables.sync();
  }

  private menuHostElement(): HTMLElement | null {
    return this.floatingMenu()?.nativeElement ?? null;
  }

  /** The input holds the document selection; give the highlight back first. */
  private leaveLinkInput(): void {
    if (this.linkMenuOpen()) {
      this.selection.restore();
    }
  }

  private isFocusInBubble(): boolean {
    const bubble = this.floatingMenu()?.nativeElement;
    return !!bubble?.contains(document.activeElement);
  }

  private returnToSelection(): void {
    // Selection first: the editor's focus handler records whatever is selected.
    this.selection.restore();
    this.focusEditor();
  }

  private focusEditor(): void {
    const editor = this.editor().nativeElement;
    editor.focus();

    setTimeout(() => {
      if (document.activeElement === document.body) {
        editor.focus();
        this.selection.restore();
      }
    });
  }

  private clearEmptyEditor(event?: Event): void {
    const editor = this.editor().nativeElement;
    const isBlank = isVisuallyBlank(editor);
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

  private getEditorElement(): HTMLDivElement | null {
    try {
      return this.editor().nativeElement;
    } catch {
      return null;
    }
  }

  private getShellElement(): HTMLDivElement | null {
    try {
      return this.editorShell().nativeElement;
    } catch {
      return null;
    }
  }
}
