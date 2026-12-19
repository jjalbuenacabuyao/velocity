import { Component, computed, model } from '@angular/core';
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
  lucideList,
  lucideSettings,
  lucideTable,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmToggleGroupImports } from '@_shared/ui/toggle-group/src';
import {
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
  IssueGroupingOption,
  IssueGroupingOptionValue,
  IssueListFieldConfig,
  IssueListFieldId,
  ISSUE_LIST_FIELD_META,
  IssueSortField,
  IssueSortOption,
} from '../../team-issues/team-issues-view-settings/issue-view-settings';
import {
  DEFAULT_SPRINT_VIEW_SETTINGS,
  SprintViewMode,
  SprintViewSettings,
} from './sprint-view-settings';

@Component({
  selector: 'vel-team-sprints-view-settings',
  imports: [
    HlmButtonImports,
    NgIcon,
    HlmSelectImports,
    HlmPopoverImports,
    HlmToggleGroupImports,
    HlmTooltipImports,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
  ],
  templateUrl: './team-sprints-view-settings.html',
  styleUrl: './team-sprints-view-settings.css',
  viewProviders: [
    provideIcons({
      lucideSettings,
      lucideList,
      lucideTable,
      lucideGripVertical,
      lucideEye,
      lucideEyeOff,
      lucideArrowUp,
      lucideArrowDown,
    }),
  ],
})
export class TeamSprintsViewSettings {
  readonly settings = model<SprintViewSettings>(DEFAULT_SPRINT_VIEW_SETTINGS);

  readonly columns = computed(() => this.settings().tableColumns);
  readonly listFields = computed(() => this.settings().listFields);

  readonly options: IssueGroupingOption[] = [
    { label: 'None', value: 'none' },
    { label: 'Status', value: 'status' },
    { label: 'Priority Level', value: 'priority' },
    { label: 'Assignee', value: 'assignee' },
    { label: 'Project', value: 'project' },
    { label: 'Tag', value: 'tag' },
    { label: 'Due date', value: 'dueDate' },
    { label: 'Start date', value: 'startDate' },
  ];

  readonly sortOptions: IssueSortOption[] = [
    { label: 'Manual', value: 'manual' },
    { label: 'Created', value: 'created' },
    { label: 'Updated', value: 'updated' },
    { label: 'Title', value: 'title' },
    { label: 'Status', value: 'status' },
    { label: 'Priority Level', value: 'priority' },
    { label: 'Start date', value: 'startDate' },
    { label: 'Due date', value: 'dueDate' },
    { label: 'Assignee', value: 'assignee' },
    { label: 'Story points', value: 'storyPoints' },
  ];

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

  selectViewMode(
    viewMode: SprintViewMode | SprintViewMode[] | null | undefined,
  ) {
    if (!viewMode || Array.isArray(viewMode)) return;

    this.settings.update((settings) => ({
      ...settings,
      viewMode,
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

  columnLabel(id: IssueColumnId) {
    return ISSUE_COLUMN_META.get(id)?.label ?? id;
  }

  toggleColumn(id: IssueColumnId) {
    this.settings.update((settings) => ({
      ...settings,
      tableColumns: settings.tableColumns.map((column) =>
        column.id === id ? { ...column, visible: !column.visible } : column,
      ),
    }));
  }

  reorderColumns(event: CdkDragDrop<IssueColumnConfig[]>) {
    const columns = [...this.settings().tableColumns];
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
    return (
      this.options.find((option) => option.value === value) ?? this.options[0]
    );
  }
}
