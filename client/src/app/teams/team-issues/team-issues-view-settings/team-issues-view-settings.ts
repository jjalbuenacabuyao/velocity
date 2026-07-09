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
  lucideKanban,
  lucideList,
  lucideSettings,
  lucideTable,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmToggleGroupImports } from '../../../libs/ui/toggle-group/src';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
  IssueGroupingOption,
  IssueGroupingOptionValue,
  IssueViewMode,
  IssueViewSettings,
} from './issue-view-settings';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

@Component({
  selector: 'vel-team-issues-view-settings',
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
  templateUrl: './team-issues-view-settings.html',
  styleUrl: './team-issues-view-settings.css',
  viewProviders: [
    provideIcons({
      lucideSettings,
      lucideList,
      lucideKanban,
      lucideTable,
      lucideGripVertical,
      lucideEye,
      lucideEyeOff,
    }),
  ],
})
export class TeamIssuesViewSettings {
  readonly settings = model<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);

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

  readonly selectedGroupingOption = computed(() =>
    this.getOption(this.settings().grouping),
  );
  readonly selectedSubGroupingOption = computed(() =>
    this.getOption(this.settings().subGrouping),
  );

  readonly optionToString = (option: IssueGroupingOption) => option.label;

  selectViewMode(viewMode: IssueViewMode | IssueViewMode[] | null | undefined) {
    if (!viewMode || Array.isArray(viewMode)) return;

    this.settings.update((settings) => ({
      ...settings,
      viewMode,
    }));
  }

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
