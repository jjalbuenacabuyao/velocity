import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  viewChild,
  input,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideLock } from '@ng-icons/lucide';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { DateTime } from 'luxon';
import { PageMutation } from '@core/mutations';
import { injectPagePermissions } from '@core/permissions/page-permission';
import { PageQuery } from '@core/queries';
import { PageAutosave } from '../page-autosave';
import { PageEditorsSelection } from '../page-editors-selection/page-editors-selection';
import { PageHistory } from '../page-history/page-history';
import { UpdatePageRequest } from '@_shared/types';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { TableOfContents } from '@_shared/ui-widgets/table-of-contents/table-of-contents';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { injectPageTitle } from '@core/navigation/page-title';

@Component({
  selector: 'vel-page',
  imports: [
    LoadError,
    HlmButtonImports,
    HlmSkeletonImports,
    NgIcon,
    PageEditorsSelection,
    PageHistory,
    Editor,
    SlashCommandMenu,
    TableOfContents,
    UserAvatar,
  ],
  templateUrl: './page.html',
  styleUrl: './page.css',
  host: {
    '(window:beforeunload)': 'warnIfUnsaved($event)',
  },
})
export class PageDetail {
  readonly workspaceId = input.required<string>();
  readonly pageId = input.required<string>();
  readonly teamId = input<string>();
  private readonly pageQueryService = inject(PageQuery);
  private readonly pageMutationService = inject(PageMutation);
  private readonly autosave = inject(PageAutosave);
  protected readonly permissions = injectPagePermissions();
  private readonly editor = viewChild(Editor);
  protected readonly body = viewChild<ElementRef<HTMLElement>>('body');
  private readonly titleInput =
    viewChild<ElementRef<HTMLTextAreaElement>>('titleInput');

  readonly pageQuery = injectQuery(() => ({
    ...this.pageQueryService.getPageById(this.workspaceId(), this.pageId()),
  }));
  readonly page = this.pageQuery.data;

  protected readonly lockIcon = lucideLock;
  protected readonly canEdit = computed(() => {
    const page = this.page();

    return page !== undefined && this.permissions.canEdit(page);
  });
  protected readonly editorsMutation = injectMutation(() => ({
    ...this.pageMutationService.updateEditors(
      this.workspaceId(),
      this.pageId(),
      this.teamId() ?? null,
    ),
  }));

  protected readonly draft = computed(() =>
    this.autosave.changes(this.pageId()),
  );
  protected readonly hasDraft = computed(
    () => Object.keys(this.draft()).length > 0,
  );
  protected readonly saveStatus = computed(() =>
    this.autosave.status(this.pageId()),
  );

  private readonly saveOnLeave = effect((onCleanup) => {
    const pageId = this.pageId();
    onCleanup(() => this.autosave.flush(pageId));
  });

  private readonly syncPageTitle = injectPageTitle(() => {
    const page = this.page();

    return page && page.title;
  });

  saveTitle(value: string) {
    const page = this.page();
    const trimmed = value.trim();

    if (
      !page ||
      trimmed === '' ||
      trimmed === (this.draft().title ?? page.title)
    ) {
      return;
    }

    this.edit({ title: trimmed });
    this.autosave.flush(page.id);
  }

  /** The title wraps but is one line, so pasted or dropped breaks are spaces. */
  joinTitleLines(input: HTMLTextAreaElement) {
    if (!input.value.includes('\n')) return;

    const join = (text: string) => text.replace(/\n+/g, ' ');
    const before = join(input.value.slice(0, input.selectionStart));
    input.value = before + join(input.value.slice(input.selectionStart));
    input.setSelectionRange(before.length, before.length);
  }

  leaveTitle(input: HTMLTextAreaElement) {
    this.saveTitle(input.value);

    // A blank name is never saved, so the field must not look as if it were.
    if (input.value.trim() === '') {
      input.value = this.draft().title ?? this.page()?.title ?? '';
    }
  }

  editContent(content: string) {
    this.edit({ content });
  }

  saveContent(content: string) {
    const page = this.page();
    if (!page) return;

    this.edit({ content });
    this.autosave.flush(page.id);
  }

  leaveContent() {
    this.editor()?.blurEditor();
  }

  warnIfUnsaved(event: BeforeUnloadEvent) {
    const input = this.titleInput()?.nativeElement;
    if (input) this.saveTitle(input.value);

    if (this.autosave.hasUnsaved()) event.preventDefault();
  }

  onTitleKeydown(event: KeyboardEvent, input: HTMLTextAreaElement) {
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      input.blur();
    }
  }

  formatUpdatedAt(updatedAt: string) {
    return DateTime.fromISO(updatedAt).toRelative();
  }

  lastEditor() {
    const page = this.page();
    return page?.updatedBy ?? page?.createdBy;
  }

  discardDraft() {
    this.autosave.discard(this.pageId());
  }

  private edit(changes: UpdatePageRequest) {
    const page = this.page();
    if (!page || !this.canEdit()) return;

    // The id comes from the page on screen, never from a route that may have
    // already moved on.
    this.autosave.edit(
      {
        workspaceId: this.workspaceId(),
        teamId: this.teamId() ?? null,
        pageId: page.id,
      },
      changes,
    );
  }
}
