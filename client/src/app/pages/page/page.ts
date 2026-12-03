import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params, title } from '@signality/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { DateTime } from 'luxon';
import { PageQuery } from '@core/queries';
import { PageAutosave } from '../page-autosave';
import { UpdatePageRequest } from '@_shared/types';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { TableOfContents } from '@_shared/ui-widgets/table-of-contents/table-of-contents';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';

/**
 * The document surface, shared by the workspace and team routes. The body
 * autosaves as it is typed and the title on Enter or on leaving it, so there is
 * no save button to forget.
 */
@Component({
  selector: 'vel-page',
  imports: [
    HlmSkeletonImports,
    Editor,
    SlashCommandMenu,
    TableOfContents,
    UserAvatar,
  ],
  templateUrl: './page.html',
  styleUrl: './page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:beforeunload)': 'warnIfUnsaved($event)',
  },
})
export class PageDetail {
  private readonly routeParams = params<{
    workspaceId: string;
    teamId?: string;
    pageId: string;
  }>();
  private readonly pageQueryService = inject(PageQuery);
  private readonly autosave = inject(PageAutosave);

  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  protected readonly teamId = computed(() => this.routeParams().teamId);
  protected readonly pageId = computed(() => this.routeParams().pageId);

  private readonly editor = viewChild(Editor);
  protected readonly body = viewChild<ElementRef<HTMLElement>>('body');
  private readonly titleInput =
    viewChild<ElementRef<HTMLTextAreaElement>>('titleInput');

  readonly pageQuery = injectQuery(() => ({
    ...this.pageQueryService.getPageById(
      this.workspaceId() ?? '',
      this.pageId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.pageId() !== undefined,
  }));
  readonly page = this.pageQuery.data;

  /** Typed but unconfirmed, shown in place of the server's copy. */
  protected readonly draft = computed(() =>
    this.autosave.changes(this.pageId()),
  );
  protected readonly hasDraft = computed(
    () => Object.keys(this.draft()).length > 0,
  );
  protected readonly saveStatus = computed(() =>
    this.autosave.status(this.pageId()),
  );

  /** Leaving a page, for another one or altogether, saves it. */
  private readonly saveOnLeave = effect((onCleanup) => {
    const pageId = this.pageId();
    onCleanup(() => this.autosave.flush(pageId));
  });

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const page = this.page();
    if (!page) return;

    this.pageTitle.set(page.title);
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

  /** Leaving the body does not wait for the pause. */
  saveContent(content: string) {
    const page = this.page();
    if (!page) return;

    this.edit({ content });
    this.autosave.flush(page.id);
  }

  /** Escape only leaves the body; what was typed stays and is saved. */
  leaveContent() {
    this.editor()?.blurEditor();
  }

  /** Closing is leaving too, including a title that was never blurred. */
  warnIfUnsaved(event: BeforeUnloadEvent) {
    const input = this.titleInput()?.nativeElement;
    if (input) this.saveTitle(input.value);

    if (this.autosave.hasUnsaved()) event.preventDefault();
  }

  /** Enter and Escape both leave the field, which saves it. */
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

  private edit(changes: UpdatePageRequest) {
    const page = this.page();
    if (!page) return;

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
