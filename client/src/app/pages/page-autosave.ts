import { HttpErrorResponse } from '@angular/common/http';
import {
  DestroyRef,
  effect,
  inject,
  Service,
  signal,
  untracked,
} from '@angular/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { Session } from '@core/auth';
import { PageMutation } from '@core/mutations';
import { PageQuery } from '@core/queries';
import { Page, UpdatePageRequest } from '@_shared/types';

/** Save once typing pauses this long… */
const IDLE_MS = 3_000;
/** …and at least this often when it never does. */
const MAX_WAIT_MS = 30_000;
/** The last delay repeats until the save goes through. */
const RETRY_MS = [2_000, 5_000, 15_000, 30_000];

export type PageSaveTarget = {
  workspaceId: string;
  teamId: string | null;
  pageId: string;
};

export type PageSaveStatus = 'saving' | 'saved' | 'retrying' | 'failed';

type PageDraft = {
  target: PageSaveTarget;
  /** Typed, not sent. */
  unsent: UpdatePageRequest;
  /** In the request in flight; there is never more than one per page. */
  sending: UpdatePageRequest | null;
  /** Refused by the server; kept on screen until edited again. */
  rejected: UpdatePageRequest;
  /** Consecutive attempts that failed for a passing reason. */
  failures: number;
};

type SaveTimers = {
  idle?: ReturnType<typeof setTimeout>;
  maxWait?: ReturnType<typeof setTimeout>;
  retry?: ReturnType<typeof setTimeout>;
  /** A save was asked for while one was in flight. */
  due?: boolean;
};

/**
 * Holds page edits until the server has them. It outlives the page component,
 * so navigating away does not drop a save that is still being retried. Nothing
 * is written to browser storage.
 */
@Service()
export class PageAutosave {
  private readonly queryClient = inject(QueryClient);
  private readonly pageQuery = inject(PageQuery);
  private readonly pageMutation = inject(PageMutation);
  private readonly session = inject(Session);

  private readonly drafts = signal<ReadonlyMap<string, PageDraft>>(new Map());
  private readonly timers = new Map<string, SaveTimers>();

  // Signing in as someone else must never send the last person's text.
  private previousUserId: string | null = null;
  private readonly discardOnAccountSwitch = effect(() => {
    const userId = this.session.userId();
    if (!userId) return;

    if (this.previousUserId && this.previousUserId !== userId) {
      untracked(() => this.discardAll());
    }
    this.previousUserId = userId;
  });

  constructor() {
    const saveIfHidden = () => {
      if (document.visibilityState === 'hidden') this.flushAll();
    };
    const saveAll = () => this.flushAll();
    const warnIfUnsaved = (event: Event) => {
      if (!this.hasUnsaved()) return;

      event.preventDefault();
      this.flushAll();
    };

    document.addEventListener('visibilitychange', saveIfHidden);
    window.addEventListener('online', saveAll);
    window.addEventListener('beforeunload', warnIfUnsaved);

    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', saveIfHidden);
      window.removeEventListener('online', saveAll);
      window.removeEventListener('beforeunload', warnIfUnsaved);
      this.timers.forEach((_, pageId) => this.clearTimers(pageId));
    });
  }

  /** What was typed and the server has not confirmed yet. */
  changes(pageId: string): UpdatePageRequest {
    const draft = this.drafts().get(pageId);

    return { ...draft?.rejected, ...draft?.sending, ...draft?.unsent };
  }

  status(pageId: string): PageSaveStatus | null {
    const draft = this.drafts().get(pageId);
    if (!draft) return null;
    if (!isEmpty(draft.rejected)) return 'failed';
    if (draft.failures > 0) return 'retrying';
    if (draft.sending) return 'saving';

    // Edits still waiting for the pause are neither saving nor saved.
    return isEmpty(draft.unsent) ? 'saved' : null;
  }

  hasUnsaved(): boolean {
    return [...this.drafts().keys()].some(
      (pageId) => !isEmpty(this.changes(pageId)),
    );
  }

  /** Records an edit; it is sent after a pause, or sooner through `flush`. */
  edit(target: PageSaveTarget, changes: UpdatePageRequest): void {
    const { pageId } = target;
    const existing = this.drafts().get(pageId);
    const draft: PageDraft = existing ?? {
      target,
      unsent: {},
      sending: null,
      rejected: {},
      failures: 0,
    };

    // A no-op, or typing that was undone, is not worth a request. A field in
    // flight is judged when that request settles.
    const stored = this.queryClient.getQueryData<Page>(
      this.pageQuery.keys.page(target.workspaceId, pageId),
    );
    const unsent = differing(
      { ...draft.unsent, ...changes },
      omitFields(stored ?? {}, draft.sending ?? {}),
    );

    const rejected = omitFields(draft.rejected, changes);
    const nothingLeft = isEmpty(unsent) && !draft.sending;
    if (nothingLeft && !existing) return;

    this.put({
      ...draft,
      target,
      unsent,
      rejected,
      failures: nothingLeft ? 0 : draft.failures,
    });

    if (nothingLeft) {
      this.clearTimers(pageId);
    } else {
      this.schedule(pageId);
    }
  }

  /** Sends what is waiting for this page now. */
  flush(pageId: string): void {
    const draft = this.drafts().get(pageId);
    if (!draft) return;

    if (draft.sending) {
      this.timersFor(pageId).due = true;
      return;
    }

    this.clearTimers(pageId);

    // One field a request, so a refused title cannot hold the body back.
    const [first, ...rest] = Object.entries(draft.unsent);
    if (!first) return;

    const sending: UpdatePageRequest = Object.fromEntries([first]);
    this.put({ ...draft, sending, unsent: Object.fromEntries(rest) });
    this.timersFor(pageId).due = rest.length > 0;

    this.send(draft.target, sending).then(
      () => this.settle(pageId, sending),
      (error: unknown) => this.fail(pageId, sending, error),
    );
  }

  /** Drops a page's edits, for a page that no longer exists. */
  discard(pageId: string): void {
    this.clearTimers(pageId);
    this.timers.delete(pageId);
    this.drafts.update((drafts) => {
      const next = new Map(drafts);
      next.delete(pageId);
      return next;
    });
  }

  private flushAll(): void {
    for (const pageId of this.drafts().keys()) {
      this.flush(pageId);
    }
  }

  private discardAll(): void {
    for (const pageId of this.drafts().keys()) {
      this.discard(pageId);
    }
  }

  private send(target: PageSaveTarget, changes: UpdatePageRequest) {
    const options = this.pageMutation.update(
      target.workspaceId,
      target.pageId,
      target.teamId,
    );

    return (
      this.queryClient
        .getMutationCache()
        // Offline has to fail like any other attempt, not sit "paused"
        // looking like a save in progress.
        .build(this.queryClient, { ...options, networkMode: 'always' })
        .execute(changes)
    );
  }

  private settle(pageId: string, sent: UpdatePageRequest): void {
    const draft = this.drafts().get(pageId);
    if (!draft) return;

    this.put({
      ...draft,
      sending: null,
      failures: 0,
      unsent: differing(draft.unsent, sent),
    });

    if (this.timers.get(pageId)?.due) this.flush(pageId);
  }

  private fail(pageId: string, sent: UpdatePageRequest, error: unknown): void {
    const draft = this.drafts().get(pageId);
    if (!draft) return;

    if (isRefusal(error)) {
      this.put({
        ...draft,
        sending: null,
        failures: 0,
        // A newer edit of the same field supersedes the refused one.
        rejected: { ...draft.rejected, ...omitFields(sent, draft.unsent) },
      });
      if (this.timers.get(pageId)?.due) this.flush(pageId);
      return;
    }

    this.clearTimers(pageId);
    this.put({
      ...draft,
      sending: null,
      failures: draft.failures + 1,
      unsent: { ...sent, ...draft.unsent },
    });

    const delay = RETRY_MS[Math.min(draft.failures, RETRY_MS.length - 1)];
    this.timersFor(pageId).retry = setTimeout(() => this.flush(pageId), delay);
  }

  private schedule(pageId: string): void {
    const timers = this.timersFor(pageId);
    // Backing off: typing must not turn into a request per pause.
    if (timers.retry !== undefined) return;

    clearTimeout(timers.idle);
    timers.idle = setTimeout(() => this.flush(pageId), IDLE_MS);
    timers.maxWait ??= setTimeout(() => this.flush(pageId), MAX_WAIT_MS);
  }

  private timersFor(pageId: string): SaveTimers {
    let timers = this.timers.get(pageId);
    if (!timers) {
      timers = {};
      this.timers.set(pageId, timers);
    }

    return timers;
  }

  private clearTimers(pageId: string): void {
    const timers = this.timers.get(pageId);
    if (!timers) return;

    clearTimeout(timers.idle);
    clearTimeout(timers.maxWait);
    clearTimeout(timers.retry);
    this.timers.set(pageId, {});
  }

  private put(draft: PageDraft): void {
    this.drafts.update((drafts) =>
      new Map(drafts).set(draft.target.pageId, draft),
    );
  }
}

/** The server understood and said no: the same request cannot succeed later. */
function isRefusal(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    error.status >= 400 &&
    error.status < 500 &&
    ![401, 408, 429].includes(error.status)
  );
}

function isEmpty(changes: UpdatePageRequest): boolean {
  return Object.keys(changes).length === 0;
}

/** The entries of `changes` whose value `known` does not already hold. */
function differing(
  changes: UpdatePageRequest,
  known: UpdatePageRequest | undefined,
): UpdatePageRequest {
  return Object.fromEntries(
    Object.entries(changes).filter(
      ([field, value]) => known?.[field as keyof UpdatePageRequest] !== value,
    ),
  );
}

/** The entries of `changes` for fields that `others` does not mention. */
function omitFields(
  changes: UpdatePageRequest,
  others: UpdatePageRequest,
): UpdatePageRequest {
  return Object.fromEntries(
    Object.entries(changes).filter(([field]) => !(field in others)),
  );
}
