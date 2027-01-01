import { computed, inject, Signal } from '@angular/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query';
import { CustomFieldQuery } from '@core/queries';
import { CustomField } from '@_shared/types';
import { compareOrder } from '@_shared/utils';
import {
  CUSTOM_COLUMN_PREFIX,
  CustomColumnId,
  customColumnFieldId,
  ISSUE_COLUMN_META,
  IssueColumnConfig,
  IssueColumnId,
  issueColumnMeta,
} from './issue-view-settings';

export type TableColumns = {
  /** The saved columns, with one for each of the workspace's custom fields. */
  columns: Signal<IssueColumnConfig[]>;
  customField: (id: IssueColumnId) => CustomField | undefined;
  label: (id: IssueColumnId) => string;
  minWidth: (id: IssueColumnId) => number;
};

export function injectTableColumns(
  saved: () => IssueColumnConfig[],
  enabled: () => boolean = () => true,
): TableColumns {
  const customFieldQuery = inject(CustomFieldQuery);
  const routeParams = params<{ workspaceId: string }>();
  const query = injectQuery(() => ({
    ...customFieldQuery.getCustomFields(routeParams().workspaceId ?? ''),
    enabled: enabled() && routeParams().workspaceId !== undefined,
  }));

  const fields = computed(
    () =>
      new Map<string, CustomField>(
        [...(query.data() ?? [])]
          .sort((a, b) => compareOrder(a.order, b.order))
          .map((field) => [field.id, field]),
      ),
  );
  const customField = (id: IssueColumnId) =>
    fields().get(customColumnFieldId(id) ?? '');

  const columns = computed(() => {
    const columns = saved();
    // Until the fields are known, a column can't be told from a deleted one's.
    if (!query.data()) return columns;

    const kept = columns.filter(
      ({ id }) => customColumnFieldId(id) === null || customField(id),
    );
    const added = [...fields().keys()]
      .map((id): CustomColumnId => `${CUSTOM_COLUMN_PREFIX}${id}`)
      .filter((id) => !kept.some((column) => column.id === id))
      .map((id) => ({
        id,
        visible: false,
        width: issueColumnMeta(id)!.defaultWidth,
      }));

    return [...kept, ...added];
  });

  return {
    columns,
    customField,
    label: (id) =>
      ISSUE_COLUMN_META.get(id)?.label ??
      customField(id)?.name ??
      'Custom field',
    minWidth: (id) => issueColumnMeta(id)!.minWidth,
  };
}
