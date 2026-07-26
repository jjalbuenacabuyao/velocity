import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  effect,
  input,
  model,
  OnDestroy,
  output,
  signal,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideALargeSmall,
  lucideBold,
  lucideChevronDown,
  lucideHeading1,
  lucideHeading2,
  lucideHeading3,
  lucideHeading4,
  lucideItalic,
  lucideLink,
  lucideList,
  lucideListChecks,
  lucideListOrdered,
  lucideStrikethrough,
  lucideUnderline,
} from '@ng-icons/lucide';
import { MenuBar, MenuItem } from '@angular/aria/menu';
import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { HlmButton } from '@spartan-ng/helm/button';

type EditorCommand = 'bold' | 'italic' | 'underline' | 'strikeThrough';
type BlockType = 'p' | 'h1' | 'h2' | 'h3' | 'h4';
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
  orderedList: boolean;
  unorderedList: boolean;
  checklist: boolean;
  link: boolean;
};

type FloatingMenuPosition = {
  top: number;
  left: number;
  transform: string;
};

type SlashCommand = {
  label: string;
  icon: string;
  apply: () => void;
};

const EMPTY_EDITOR_HTML = '<p><br></p>';

@Component({
  selector: 'vel-editor',
  imports: [HlmButton, MenuBar, MenuItem, NgIcon, Toolbar, ToolbarWidget],
  templateUrl: './editor.html',
  styleUrl: './editor.css',
  viewProviders: [
    provideIcons({
      lucideBold,
      lucideChevronDown,
      lucideHeading1,
      lucideHeading2,
      lucideHeading3,
      lucideHeading4,
      lucideItalic,
      lucideLink,
      lucideList,
      lucideListChecks,
      lucideListOrdered,
      lucideStrikethrough,
      lucideALargeSmall,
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
    transform: 'translateX(-50%)',
  });
  protected readonly activeBlockLabel = signal('Regular text');
  protected readonly activeStates = signal({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    orderedList: false,
    unorderedList: false,
    checklist: false,
    link: false,
  });

  protected readonly slashMenuOpen = signal(false);
  protected readonly slashMenuActiveIndex = signal(0);
  protected readonly slashMenuPosition = signal<FloatingMenuPosition>({
    top: 0,
    left: 0,
    transform: 'none',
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

  protected readonly slashCommands: readonly SlashCommand[] = [
    { label: 'Paragraph', icon: 'lucideALargeSmall', apply: () => this.setBlockType('p') },
    { label: 'Heading 1', icon: 'lucideHeading1', apply: () => this.setBlockType('h1') },
    { label: 'Heading 2', icon: 'lucideHeading2', apply: () => this.setBlockType('h2') },
    { label: 'Heading 3', icon: 'lucideHeading3', apply: () => this.setBlockType('h3') },
    { label: 'Heading 4', icon: 'lucideHeading4', apply: () => this.setBlockType('h4') },
    { label: 'Bullet list', icon: 'lucideList', apply: () => this.setListType('ul') },
    { label: 'Numbered list', icon: 'lucideListOrdered', apply: () => this.setListType('ol') },
    { label: 'Checklist', icon: 'lucideListChecks', apply: () => this.setListType('checklist') },
  ];

  private readonly editor =
    viewChild.required<ElementRef<HTMLDivElement>>('editor');
  private readonly floatingMenu =
    viewChild<ElementRef<HTMLDivElement>>('floatingMenu');
  private readonly linkInput =
    viewChild<ElementRef<HTMLInputElement>>('linkInput');
  private readonly slashMenu =
    viewChild<ElementRef<HTMLDivElement>>('slashMenu');
  private savedRange: Range | null = null;
  private readonly taskGutterWidth = 26;
  private readonly onSelectionChange = () => {
    this.saveSelection();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.updateSelectionMenu();
  };

  constructor() {
    effect(() => {
      const value = this.getEditableHtmlFromValue(this.value());
      const editor = this.getEditorElement();

      if (editor === document.activeElement) {
        return;
      }

      if (editor && editor.innerHTML !== value) {
        editor.innerHTML = value;
        this.contentEmpty.set(this.isEditorEmpty(editor));
      }
    });
  }

  ngAfterViewInit(): void {
    // Chrome otherwise creates <div> (instead of <p>) blocks on Enter —
    // e.g. when exiting a list — which getBlockAncestor/getCurrentBlock
    // (recognizing only p/h1-h4/li) cannot resolve as blocks.
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.addEventListener('selectionchange', this.onSelectionChange);
    this.refreshActiveStates();
  }

  ngOnDestroy(): void {
    document.removeEventListener('selectionchange', this.onSelectionChange);
  }

  protected onEditorInput(): void {
    this.clearEmptyEditor();
    this.normalizeChecklists();
    this.saveSelection();
    this.emitHtml();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.updateSlashMenu();
  }

  protected onEditorKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      // Only consume Escape when it dismisses one of the editor's own menus;
      // otherwise let it bubble so a host (e.g. inline editors) can cancel.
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
          (i) => (i - 1 + this.slashCommands.length) % this.slashCommands.length,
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

    if ((event.metaKey || event.ctrlKey) && !event.shiftKey) {
      const key = event.key.toLowerCase();
      if (key === 'b' || key === 'i' || key === 'u') {
        event.preventDefault();
        this.runCommand(
          key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline',
        );
      }
    }
  }

  protected onEditorSelectionChange(): void {
    this.saveSelection();
    this.updateActiveBlock();
    this.refreshActiveStates();
    this.updateSelectionMenu();

    if (this.slashMenuOpen() && !this.isCaretAtSlashTrigger()) {
      this.closeSlashMenu();
    }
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
      // `Range.deleteContents()` only empties the text node's data — it
      // doesn't insert the `<br>` placeholder browsers expect for a blank
      // line. Normalize back to the canonical empty-block shape so the block
      // stays visible and list creation moves a placeholder into the `<li>`.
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
    document.execCommand(command);
    this.afterFormatting();
  }

  protected setBlockType(type: BlockType): void {
    this.restoreSelection();
    if (!this.applyPartialBlockType(type)) {
      document.execCommand('formatBlock', false, type);
    }
    this.textMenuOpen.set(false);
    this.afterFormatting();
  }

  // List structure is built with direct DOM manipulation instead of
  // execCommand('insertUnorderedList'/'insertOrderedList'): Chrome's list
  // commands merge the current block into neighboring lists (retagging all
  // their items) and nest the created list inside the current <p>, so their
  // output depends unpredictably on surrounding DOM.
  protected setListType(type: ListType): void {
    this.restoreSelection();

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

  protected createLink(): void {
    const currentLink = this.findClosestLink();
    this.linkUrl.set(currentLink?.getAttribute('href') ?? '');
    this.linkMenuOpen.update((open) => !open);
    this.textMenuOpen.set(false);
    this.listMenuOpen.set(false);

    if (this.linkMenuOpen()) {
      setTimeout(() => this.linkInput()?.nativeElement.focus());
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
    this.focusEditor();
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
    if (event.target instanceof HTMLInputElement) {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.cancelLink();
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeMenus();
      this.focusEditor();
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
    this.textMenuOpen.update((open) => !open);
    this.listMenuOpen.set(false);
    this.linkMenuOpen.set(false);

    if (this.textMenuOpen()) {
      setTimeout(() => this.focusFirstMenuItem('.text-submenu'));
    }
  }

  protected toggleListMenu(): void {
    this.listMenuOpen.update((open) => !open);
    this.textMenuOpen.set(false);
    this.linkMenuOpen.set(false);

    if (this.listMenuOpen()) {
      setTimeout(() => this.focusFirstMenuItem('.list-submenu'));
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
    this.closeMenus();
    this.focusEditor();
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
      this.selectionMenuOpen.set(false);
      return;
    }

    const range = selection.getRangeAt(0);
    if (!this.editor().nativeElement.contains(range.commonAncestorContainer)) {
      this.selectionMenuOpen.set(false);
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      this.selectionMenuOpen.set(false);
      return;
    }

    this.floatingPosition.set(this.getSelectionFloatingPosition(rect));
    this.selectionMenuOpen.set(true);
  }

  private getSelectionFloatingPosition(rect: DOMRect): FloatingMenuPosition {
    const estimatedMenuWidth = 284;
    const viewportPadding = 8;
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
      transform: 'translateX(-50%)',
    };
  }

  private updateSlashMenu(): void {
    const trigger = this.getSlashTrigger();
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
    if (!trigger || !selection || selection.rangeCount === 0 || !selection.isCollapsed) {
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
      transform: 'none',
    };
  }

  private focusFirstMenuItem(containerSelector?: string): void {
    const menu = this.floatingMenu()?.nativeElement;
    const container = containerSelector
      ? menu?.querySelector(containerSelector)
      : menu;
    const item = container?.querySelector<HTMLElement>(
      this.getMenuItemSelector(),
    );
    item?.focus();
  }

  private focusMenuItem(key: string): void {
    const menu = this.floatingMenu()?.nativeElement;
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
        ? activeElement.closest('.floating-menubar')
        : null;

    return (submenu ?? menubar ?? menu) as HTMLElement;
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
        orderedList: false,
        unorderedList: false,
        checklist: false,
        link: false,
      });
      return;
    }

    const list = this.getClosestList(this.getCurrentBlock());
    const listType = list ? this.getEffectiveListType(list) : null;
    this.activeStates.set({
      bold: this.queryCommandState('bold'),
      italic: this.queryCommandState('italic'),
      underline: this.queryCommandState('underline'),
      strikeThrough: this.queryCommandState('strikeThrough'),
      orderedList: listType === 'ol',
      unorderedList: listType === 'ul',
      checklist: listType === 'checklist',
      link: !!this.findClosestLink(),
    });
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

  // All list operations move existing nodes (never clone), so a selection
  // anchored in text nodes stays valid across the mutation; it is re-applied
  // afterwards rather than trusting the browser's range repair. If an
  // endpoint sat directly on a removed element (e.g. an empty block), the
  // selection collapses into the fallback block instead.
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
      startBlock.tagName === 'LI'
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
        /^(P|H1|H2|H3|H4|LI)$/.test(current.tagName)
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
        /^(P|H1|H2|H3|H4|LI)$/.test(node.tagName)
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

  private closeMenus(): void {
    this.selectionMenuOpen.set(false);
    this.closeNestedMenus();
    this.closeSlashMenu();
  }

  private closeSlashMenu(): void {
    this.slashMenuOpen.set(false);
    this.slashMenuTriggerRange = null;
  }

  private scrollActiveSlashItemIntoView(): void {
    const items = this.slashMenu()?.nativeElement.querySelectorAll<HTMLElement>(
      '.slash-menu-item',
    );
    items?.[this.slashMenuActiveIndex()]?.scrollIntoView({ block: 'nearest' });
  }

  private focusEditor(): void {
    const editor = this.editor().nativeElement;
    editor.focus();

    // The floating menu's aria widgets restore focus asynchronously while
    // the menu is torn down, which can land focus on <body> right after a
    // submenu action — re-assert the editor focus if that happens.
    setTimeout(() => {
      if (document.activeElement === document.body) {
        editor.focus();
        this.restoreSelection();
      }
    });
  }

  private clearEmptyEditor(): void {
    const editor = this.editor().nativeElement;
    const isBlank = this.isEditorVisuallyBlank(editor);
    this.contentEmpty.set(isBlank);

    if (isBlank && editor.innerHTML !== EMPTY_EDITOR_HTML) {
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
        if (mode === 'editing' && this.isEditorEmpty(node)) {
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

    return normalized;
  }

  private appendNormalizedBlock(
    parent: HTMLElement,
    block: HTMLElement,
    mode: NormalizeMode,
  ): void {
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

    if (mode === 'editing') {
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

  // Legacy content produced by the old execCommand-based list handling could
  // nest block elements inside a paragraph (e.g. <p>intro<ul>…</ul>tail</p>).
  // Split such blocks flat: inline runs keep the source tag, block children
  // are lifted out as siblings.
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
    return /^(P|H1|H2|H3|H4|UL|OL)$/.test(element.tagName);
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
      element.querySelector('img, video, iframe, svg, canvas') !== null;

    return !hasText && !hasMedia;
  }

  // User edits can leave a text-empty editor that still contains a list the
  // caret sits in (e.g. select-all + Backspace inside a list) — this keeps
  // clearEmptyEditor() from wiping that structure out from under the caret.
  private isEditorVisuallyBlank(element: HTMLElement): boolean {
    return (
      this.isEditorEmpty(element) && element.querySelector('ul, ol') === null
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
      this.slashMenuOpen()
    );
  }

  /** Blurs the editable element, committing the current value via `blurred`. */
  blurEditor(): void {
    this.getEditorElement()?.blur();
  }

  /**
   * Empties the editor, keeping the caret if it currently holds focus. Hosts
   * that clear their model while the editor is focused (posting a comment with
   * ⌘⏎) need this: the value effect deliberately defers to the live DOM there,
   * so setting `value` to '' alone would leave the typed content on screen.
   */
  clear(): void {
    const editor = this.getEditorElement();
    if (!editor) return;

    const wasFocused = editor === document.activeElement;

    this.closeMenus();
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
  }
}
