import { Component, computed, inject, input, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideHistory } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { DateTime } from 'luxon';
import { PageMutation } from '@core/mutations';
import { PageQuery } from '@core/queries';
import { PageVersionSummary } from '@_shared/types';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { shortDate } from '@_shared/utils/short-date';
import { PageAutosave } from '../page-autosave';

type Day = { label: string; versions: PageVersionSummary[] };

/** Opens what the page said before, to read it or to bring it back. */
@Component({
  selector: 'vel-page-history',
  imports: [
    Editor,
    HlmButtonImports,
    HlmDialogImports,
    HlmSkeletonImports,
    LoadError,
    NgIcon,
    UserAvatar,
  ],
  templateUrl: './page-history.html',
})
export class PageHistory {
  private readonly pageQuery = inject(PageQuery);
  private readonly pageMutation = inject(PageMutation);
  private readonly autosave = inject(PageAutosave);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string | null>();
  readonly pageId = input.required<string>();

  protected readonly historyIcon = lucideHistory;
  protected readonly skeletonRows = [0, 1, 2, 3];

  protected readonly state = signal<BrnDialogState>('closed');
  private readonly isOpen = computed(() => this.state() === 'open');
  private readonly pickedId = signal<string | null>(null);

  protected readonly versionsQuery = injectQuery(() => ({
    ...this.pageQuery.getPageVersions(this.workspaceId(), this.pageId()),
    enabled: this.isOpen(),
  }));

  /** The page as it is now. */
  protected readonly current = computed(() => this.versionsQuery.data()?.[0]);
  protected readonly selected = computed(
    () =>
      this.versionsQuery.data()?.find(({ id }) => id === this.pickedId()) ??
      this.current(),
  );

  protected readonly versionQuery = injectQuery(() => ({
    ...this.pageQuery.getPageVersion(
      this.workspaceId(),
      this.pageId(),
      this.selected()?.id ?? '',
    ),
    enabled: this.isOpen() && this.selected() !== undefined,
  }));

  protected readonly days = computed(() => {
    const days: Day[] = [];
    for (const version of this.versionsQuery.data() ?? []) {
      const label = dayOf(version.updatedAt);
      const last = days.at(-1);
      if (last?.label === label) last.versions.push(version);
      else days.push({ label, versions: [version] });
    }

    return days;
  });

  /** A save still on its way would land on top of the restored version. */
  protected readonly isSaving = computed(
    () =>
      Object.keys(this.autosave.changes(this.pageId())).length > 0 &&
      this.autosave.status(this.pageId()) !== 'failed',
  );

  protected readonly restoreMutation = injectMutation(() => {
    const pageId = this.pageId();
    const options = this.pageMutation.restore(
      this.workspaceId(),
      pageId,
      this.teamId(),
    );

    return {
      ...options,
      onSuccess: (
        ...args: Parameters<NonNullable<typeof options.onSuccess>>
      ) => {
        this.autosave.discard(pageId);
        this.state.set('closed');
        return options.onSuccess?.(...args);
      },
    };
  });

  protected follow(state: BrnDialogState) {
    this.state.set(state);
    if (state !== 'open') return;

    this.pickedId.set(null);
    this.autosave.flush(this.pageId());
  }

  protected pick(version: PageVersionSummary) {
    this.pickedId.set(version.id);
  }

  protected timeOf(at: string) {
    return DateTime.fromISO(at).toLocaleString(DateTime.TIME_SIMPLE);
  }

  protected momentOf(at: string) {
    return `${shortDate(at)}, ${this.timeOf(at)}`;
  }
}

function dayOf(at: string): string {
  const daysAgo = DateTime.now()
    .startOf('day')
    .diff(DateTime.fromISO(at).startOf('day'), 'days').days;
  if (Math.round(daysAgo) === 0) return 'Today';
  if (Math.round(daysAgo) === 1) return 'Yesterday';

  return shortDate(at);
}
