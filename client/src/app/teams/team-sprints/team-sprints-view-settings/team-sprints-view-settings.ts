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
import { HlmToggleGroupImports } from '../../../libs/ui/toggle-group/src';
import {
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
  IssueGroupingOption,
  IssueGroupingOptionValue,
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
    }),
  ],
})
export class TeamSprintsViewSettings {
  readonly settings = model<SprintViewSettings>(DEFAULT_SPRINT_VIEW_SETTINGS);

  readonly columns = computed(() => this.settings().tableColumns);

  readonly options: IssueGroupingOption[] = [
    {
      label: 'None',
      value: 'none',
    },
    {
      label: 'Status',
      value: 'status',
    },
    {
      label: 'Priority Level',
      value: 'priority',
    },
    {
      label: 'Assignee',
      value: 'assignee',
    },
  ];

  readonly selectedSubGroupingOption = computed(() =>
    this.getOption(this.settings().subGrouping),
  );

  readonly optionToString = (option: IssueGroupingOption) => option.label;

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

  private getOption(value: IssueGroupingOptionValue) {
    return (
      this.options.find((option) => option.value === value) ?? this.options[0]
    );
  }
}
