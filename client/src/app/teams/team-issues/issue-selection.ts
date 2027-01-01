import { computed, inject, linkedSignal, Signal } from '@angular/core';
import { injectIsFetching, injectIsMutating } from '@tanstack/angular-query';
import { IssueMutation } from '@core/mutations';
import { Issue } from '@_shared/types';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { BoardVirtualRow } from './board/board-virtualization';
import { VirtualIssueListRow } from './issue-group/issue-group-virtualization';

type Row = VirtualIssueListRow | BoardVirtualRow;

/**
 * The issues ticked in a view, to change together. Only those in the rows it
 * shows count, so a change never reaches one that is filtered out or in a
 * collapsed group.
 */
export function injectIssueSelection(
  rows: Signal<readonly Row[]>,
  feedScope: Signal<IssueListScope | undefined>,
) {
  const { keys } = inject(IssueMutation);
  const moving = injectIsMutating(() => ({ mutationKey: keys.move }));
  const fetching = injectIsFetching(() => ({ queryKey: ['issue'] }));

  const ids = linkedSignal<IssueListScope | undefined, ReadonlySet<string>>({
    source: feedScope,
    computation: () => new Set(),
  });
  let lastToggledKey: string | null = null;

  // An issue that changes groups leaves its old one before its new one has
  // loaded, and stays ticked meanwhile.
  const isSettling = computed(
    () =>
      moving() > 0 ||
      fetching() > 0 ||
      rows().some((row) => row.kind === 'loading'),
  );

  const issues = linkedSignal<
    { ids: ReadonlySet<string>; rows: readonly Row[]; isSettling: boolean },
    Issue[]
  >({
    source: () => ({ ids: ids(), rows: rows(), isSettling: isSettling() }),
    computation: ({ ids, rows, isSettling }, previous) => {
      if (ids.size === 0) return [];

      // By id: an issue with several tags is listed once under each.
      const ticked = new Map<string, Issue>();
      for (const row of rows) {
        if (row.kind === 'issue' && ids.has(row.issue.id)) {
          ticked.set(row.issue.id, row.issue);
        }
      }
      if (isSettling) {
        for (const issue of previous?.value ?? []) {
          if (ids.has(issue.id) && !ticked.has(issue.id)) {
            ticked.set(issue.id, issue);
          }
        }
      }

      return [...ticked.values()];
    },
  });

  return {
    issues: issues.asReadonly(),
    isSelecting: computed(() => issues().length > 0),
    isSelected: (issue: Issue) => ids().has(issue.id),
    clear: () => ids.set(new Set()),

    /** With `toLast`, does the same to every row since the last one ticked. */
    toggle(
      row: Row & { kind: 'issue' },
      among: readonly Row[],
      toLast: boolean,
    ) {
      const start = among.findIndex(({ key }) => key === lastToggledKey);
      const end = among.findIndex(({ key }) => key === row.key);
      const toggled =
        toLast && start !== -1
          ? among.slice(Math.min(start, end), Math.max(start, end) + 1)
          : [row];
      lastToggledKey = row.key;

      const isSelected = !ids().has(row.issue.id);
      ids.update((current) => {
        const next = new Set(current);
        for (const other of toggled) {
          if (other.kind !== 'issue') continue;
          if (isSelected) next.add(other.issue.id);
          else next.delete(other.issue.id);
        }

        return next;
      });
    },
  };
}
