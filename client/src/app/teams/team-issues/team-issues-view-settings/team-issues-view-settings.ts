import {
  booleanAttribute,
  Component,
  computed,
  input,
  model,
} from '@angular/core';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideEye,
  lucideEyeOff,
  lucideGripVertical,
  lucideSettings,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_LIST_FIELD_META,
  IssueGroupingOption,
  IssueGroupingOptionValue,
  IssueListFieldConfig,
  IssueListFieldId,
  IssueSortField,
  IssueSortOption,
  IssueViewSettings,
} from './issue-view-settings';
import { injectTableColumns } from './inject-table-columns';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

@Component({
  selector: 'vel-team-issues-view-settings',
  imports: [
    HlmButtonImports,
    NgIcon,
    HlmSelectImports,
    HlmPopoverImports,
    HlmTooltipImports,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
  ],
  templateUrl: './team-issues-view-settings.html',
  styleUrl: './team-issues-view-settings.css',
  viewProviders: [
    provideIcons({
      lucideSettings,
      lucideGripVertical,
      lucideEye,
      lucideEyeOff,
      lucideArrowUp,
      lucideArrowDown,
    }),
  ],
})
export class TeamIssuesViewSettings {
  readonly settings = model<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);

  readonly teamGrouping = input(false, { transform: booleanAttribute });

  private readonly tableColumns = injectTableColumns(
    () => this.settings().tableColumns,
    () => this.settings().viewMode === 'table',
  );
  readonly columns = this.tableColumns.columns;
  readonly listFields = computed(() => this.settings().listFields);

  readonly options = computed<IssueGroupingOption[]>(() => [
    { label: 'None', value: 'none' },
    { label: 'Status', value: 'status' },
    { label: 'Priority level', value: 'priority' },
    { label: 'Assignee', value: 'assignee' },
    ...(this.teamGrouping() ? [{ label: 'Team', value: 'team' } as const] : []),
    { label: 'Project', value: 'project' },
    { label: 'Sprint', value: 'sprint' },
    { label: 'Tag', value: 'tag' },
    { label: 'Due date', value: 'dueDate' },
    { label: 'Start date', value: 'startDate' },
  ]);

  readonly sortOptions: IssueSortOption[] = [
    { label: 'Manual', value: 'manual' },
    { label: 'Created', value: 'created' },
    { label: 'Updated', value: 'updated' },
    { label: 'Title', value: 'title' },
    { label: 'Status', value: 'status' },
    { label: 'Priority level', value: 'priority' },
    { label: 'Start date', value: 'startDate' },
    { label: 'Due date', value: 'dueDate' },
    { label: 'Assignee', value: 'assignee' },
    { label: 'Story points', value: 'storyPoints' },
  ];

  readonly selectedGroupingOption = computed(() =>
    this.getOption(this.settings().grouping),
  );
  readonly selectedSubGroupingOption = computed(() =>
    this.getOption(this.settings().subGrouping),
  );
  readonly selectedSortOption = computed(
    () =>
      this.sortOptions.find(
        (option) => option.value === this.settings().sortField,
      ) ?? this.sortOptions[0],
  );

  readonly optionToString = (option: IssueGroupingOption) => option.label;
  readonly sortOptionToString = (option: IssueSortOption) => option.label;

  selectGrouping(option: IssueGroupingOption | null | undefined) {
    const grouping = option?.value ?? 'none';
    const subGrouping =
      this.settings().subGrouping === grouping
        ? 'none'
        : this.settings().subGrouping;

    this.settings.update((settings) => ({
      ...settings,
      grouping,
      subGrouping,
    }));
  }

  selectSubGrouping(option: IssueGroupingOption | null | undefined) {
    this.settings.update((settings) => ({
      ...settings,
      subGrouping: option?.value ?? 'none',
    }));
  }

  selectSortField(option: IssueSortOption | null | undefined) {
    const sortField: IssueSortField = option?.value ?? 'manual';

    this.settings.update((settings) => ({
      ...settings,
      sortField,
    }));
  }

  toggleSortDirection() {
    this.settings.update((settings) => ({
      ...settings,
      sortDirection: settings.sortDirection === 'asc' ? 'desc' : 'asc',
    }));
  }

  protected readonly columnLabel = this.tableColumns.label;

  toggleColumn(id: IssueColumnId) {
    const tableColumns = this.columns().map((column) =>
      column.id === id ? { ...column, visible: !column.visible } : column,
    );

    this.settings.update((settings) => ({ ...settings, tableColumns }));
  }

  reorderColumns(event: CdkDragDrop<IssueColumnConfig[]>) {
    const columns = [...this.columns()];
    moveItemInArray(columns, event.previousIndex, event.currentIndex);

    this.settings.update((settings) => ({
      ...settings,
      tableColumns: columns,
    }));
  }

  listFieldLabel(id: IssueListFieldId) {
    return ISSUE_LIST_FIELD_META.get(id)?.label ?? id;
  }

  toggleListField(id: IssueListFieldId) {
    this.settings.update((settings) => ({
      ...settings,
      listFields: settings.listFields.map((field) =>
        field.id === id ? { ...field, visible: !field.visible } : field,
      ),
    }));
  }

  // Nothing may sort below the pinned assignee.
  readonly canSortListField = (index: number) =>
    index < this.listFields().length - 1;

  reorderListFields(event: CdkDragDrop<IssueListFieldConfig[]>) {
    const listFields = [...this.settings().listFields];
    moveItemInArray(listFields, event.previousIndex, event.currentIndex);

    this.settings.update((settings) => ({
      ...settings,
      listFields,
    }));
  }

  private getOption(value: IssueGroupingOptionValue) {
    const options = this.options();

    return options.find((option) => option.value === value) ?? options[0];
  }
}
