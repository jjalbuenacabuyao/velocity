import {
  effect,
  inject,
  linkedSignal,
  untracked,
  WritableSignal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { queryParams } from '@signality/core';
import { IssueFilterField } from '@_shared/types';
import {
  areIssueFiltersEqual,
  decodeIssueFilters,
  encodeIssueFilters,
} from '@_shared/utils';

type ViewQueryParams = Partial<
  Record<IssueFilterField | 'view' | 'savedView', string | string[]>
>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * Keeps a list page's filters, saved view and view mode in step with the URL,
 * so that what is on screen can be linked to.
 */
export function injectViewUrlState<Settings extends { viewMode: string }>(
  settings: WritableSignal<Settings>,
  coerceViewMode: (value: unknown) => Settings['viewMode'],
  filterFields?: readonly IssueFilterField[],
) {
  const router = inject(Router);
  const route = inject(ActivatedRoute);
  const urlParams = queryParams<ViewQueryParams>();

  const filters = linkedSignal(
    () => decodeIssueFilters(urlParams(), filterFields),
    { equal: areIssueFiltersEqual },
  );
  const activeViewId = linkedSignal(() => first(urlParams().savedView) ?? null);

  // A `?view=` in the URL (a shared link, a back button) wins over the stored
  // mode. Without one the stored mode stands and is written to the URL: an
  // absent param must never read as "list". This effect has to be created
  // before the one that writes the URL, or a deep link is overwritten by the
  // stored mode before it is read.
  effect(
    () => {
      const view = first(urlParams().view);
      if (view === undefined) return;

      const viewMode = coerceViewMode(view);
      const current = untracked(settings);

      if (current.viewMode !== viewMode) {
        settings.set({ ...current, viewMode });
      }
    },
    { debugName: 'syncViewModeFromUrl' },
  );

  effect(
    () => {
      const desired: Record<string, string | null> = {
        ...encodeIssueFilters(filters()),
        view: settings().viewMode,
        savedView: activeViewId(),
      };

      const current = untracked(urlParams) as Partial<
        Record<string, string | string[]>
      >;
      const isInSync = Object.entries(desired).every(
        ([key, value]) => (first(current[key]) ?? null) === value,
      );

      if (!isInSync) {
        void router.navigate([], {
          relativeTo: route,
          queryParams: desired,
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    },
    { debugName: 'syncStateToUrl' },
  );

  return { filters, activeViewId };
}
