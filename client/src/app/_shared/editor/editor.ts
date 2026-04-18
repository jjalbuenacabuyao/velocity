import {
  AfterViewInit,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { EditLinkDialog, EditLinkDialogResult } from './edit-link-dialog/edit-link-dialog';

@Component({
  selector: 'vel-editor',
  imports: [
    Toolbar,
    ToolbarWidget,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatTooltipModule,
  ],
  templateUrl: './editor.html',
  styleUrl: './editor.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'block w-full min-w-0 max-w-full overflow-hidden bg-surface-container-highest rounded-sm border-2 border-transparent focus-within:border-primary',
  },
})
export class Editor implements AfterViewInit, OnDestroy {
  protected readonly editableRef = viewChild<ElementRef<HTMLDivElement>>('editable');
  readonly html = input('');
  readonly placeholder = input('Type here...');
  readonly htmlChange = output<string>();
  private readonly dialog = inject(MatDialog);
  private viewInitialized = false;
  private currentHtml = '';
  private readonly activeStates = signal({
    bold: false,
    italic: false,
    underline: false,
    orderedList: false,
    unorderedList: false,
    link: false,
  });
  private readonly onSelectionChange = () => this.refreshActiveStates();

  constructor() {
    effect(() => {
      this.currentHtml = this.html() ?? '';
      this.syncEditorWithInput();
    });
  }

  ngAfterViewInit() {
    this.viewInitialized = true;
    this.syncEditorWithInput();
    this.emitCurrentHtml();
    this.refreshActiveStates();
    document.addEventListener('selectionchange', this.onSelectionChange);
  }

  ngOnDestroy() {
    document.removeEventListener('selectionchange', this.onSelectionChange);
  }

  protected preventToolbarMouseDown(event: MouseEvent) {
    event.preventDefault();
  }

  protected applyCommand(
    command: 'bold' | 'italic' | 'underline' | 'insertOrderedList' | 'insertUnorderedList',
  ) {
    this.focusEditor();
    document.execCommand(command, false);
    this.emitCurrentHtml();
    this.refreshActiveStates();
  }

  protected createLink() {
    const selection = window.getSelection();
    const selectedLink = this.findSelectedLink(selection);
    const savedRange = this.captureEditorSelectionRange(selection, selectedLink);
    const initialValues = this.getInitialLinkDialogValues(selection);

    const dialogRef = this.dialog.open(EditLinkDialog, {
      data: {
        text: initialValues.text,
        url: initialValues.url,
      },
    });

    dialogRef.afterClosed().subscribe((result?: EditLinkDialogResult) => {
      if (!result) return;

      const url = this.normalizeUrl(result.url.trim());
      if (!url) return;

      const linkText = result.text.trim() || url;
      const safeUrl = this.escapeHtml(url);
      const safeText = this.escapeHtml(linkText);

      this.focusEditor();
      if (savedRange) {
        this.restoreEditorSelectionRange(savedRange);
      } else {
        this.placeCaretAtEnd();
      }
      document.execCommand('insertHTML', false, `<a href="${safeUrl}">${safeText}</a>`);
      this.emitCurrentHtml();
      this.refreshActiveStates();
    });
  }

  protected onEditorInput() {
    this.emitCurrentHtml();
    this.refreshActiveStates();
  }

  protected isActive(
    action: 'bold' | 'italic' | 'underline' | 'orderedList' | 'unorderedList' | 'link',
  ) {
    return this.activeStates()[action];
  }

  private syncEditorWithInput() {
    if (!this.viewInitialized) return;

    const editable = this.editableRef()?.nativeElement;
    if (!editable) return;

    if (editable.innerHTML !== this.currentHtml) {
      editable.innerHTML = this.currentHtml;
    }
  }

  private focusEditor() {
    const editable = this.editableRef()?.nativeElement;
    if (!editable) return;

    editable.focus();
  }

  private emitCurrentHtml() {
    const editable = this.editableRef()?.nativeElement;
    if (!editable) return;

    this.currentHtml = editable.innerHTML;
    this.htmlChange.emit(this.currentHtml);
  }

  private isSelectionInsideEditor(selection: Selection) {
    const editable = this.editableRef()?.nativeElement;
    if (!editable) return false;

    return editable.contains(selection.anchorNode) && editable.contains(selection.focusNode);
  }

  private normalizeUrl(url: string) {
    if (!url) return '';
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url)) return url;
    return `https://${url}`;
  }

  private refreshActiveStates() {
    if (!this.viewInitialized) return;

    const selection = window.getSelection();
    const isInsideEditor = !!selection && this.isSelectionInsideEditor(selection);

    if (!isInsideEditor) {
      this.activeStates.set({
        bold: false,
        italic: false,
        underline: false,
        orderedList: false,
        unorderedList: false,
        link: false,
      });
      return;
    }

    this.activeStates.set({
      bold: this.queryCommandState('bold'),
      italic: this.queryCommandState('italic'),
      underline: this.queryCommandState('underline'),
      orderedList: this.queryCommandState('insertOrderedList'),
      unorderedList: this.queryCommandState('insertUnorderedList'),
      link: this.isLinkActive(selection),
    });
  }

  private queryCommandState(command: string) {
    try {
      return document.queryCommandState(command);
    } catch {
      return false;
    }
  }

  private isLinkActive(selection: Selection) {
    return !!this.findSelectedLink(selection);
  }

  private captureEditorSelectionRange(
    selection: Selection | null,
    linkToReplace: HTMLAnchorElement | null,
  ) {
    if (
      linkToReplace &&
      selection &&
      selection.rangeCount > 0 &&
      selection.getRangeAt(0).collapsed
    ) {
      const linkRange = document.createRange();
      linkRange.selectNode(linkToReplace);
      return linkRange;
    }

    if (!selection || selection.rangeCount === 0) return null;
    if (!this.isSelectionInsideEditor(selection)) return null;

    return selection.getRangeAt(0).cloneRange();
  }

  private restoreEditorSelectionRange(range: Range | null) {
    if (!range) return;

    const selection = window.getSelection();
    if (!selection) return;

    selection.removeAllRanges();
    selection.addRange(range);
  }

  private placeCaretAtEnd() {
    const editable = this.editableRef()?.nativeElement;
    if (!editable) return;

    const selection = window.getSelection();
    if (!selection) return;

    const range = document.createRange();
    range.selectNodeContents(editable);
    range.collapse(false);

    selection.removeAllRanges();
    selection.addRange(range);
  }

  private getInitialLinkDialogValues(selection: Selection | null) {
    const link = this.findSelectedLink(selection);
    const selectedText =
      selection && this.isSelectionInsideEditor(selection) ? selection.toString().trim() : '';

    return {
      text: selectedText || link?.textContent?.trim() || '',
      url: link?.getAttribute('href')?.trim() || '',
    };
  }

  private findSelectedLink(selection: Selection | null): HTMLAnchorElement | null {
    const editable = this.editableRef()?.nativeElement;
    if (!editable || !selection || !this.isSelectionInsideEditor(selection)) return null;

    const anchorNode = selection.anchorNode;
    if (!anchorNode) return null;

    const anchorElement =
      anchorNode.nodeType === Node.ELEMENT_NODE
        ? (anchorNode as Element)
        : anchorNode.parentElement;
    if (!anchorElement) return null;

    const link = anchorElement.closest('a');
    if (!link || !editable.contains(link)) return null;

    return link as HTMLAnchorElement;
  }

  private escapeHtml(value: string) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
