import { Component, computed, model } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSettings } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import {
  IssueGroupingOption,
  IssueGroupingOptionValue,
} from '../../team-issues/team-issues-view-settings/issue-view-settings';
import {
  DEFAULT_SPRINT_VIEW_SETTINGS,
  SprintViewSettings,
} from './sprint-view-settings';

@Component({
  selector: 'vel-team-sprints-view-settings',
  imports: [HlmButtonImports, NgIcon, HlmSelectImports, HlmPopoverImports],
  templateUrl: './team-sprints-view-settings.html',
  styleUrl: './team-sprints-view-settings.css',
  viewProviders: [provideIcons({ lucideSettings })],
})
export class TeamSprintsViewSettings {
  readonly settings = model<SprintViewSettings>(DEFAULT_SPRINT_VIEW_SETTINGS);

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

  selectSubGrouping(option: IssueGroupingOption | null | undefined) {
    this.settings.update((settings) => ({
      ...settings,
      subGrouping: option?.value ?? 'none',
    }));
  }

  private getOption(value: IssueGroupingOptionValue) {
    return (
      this.options.find((option) => option.value === value) ?? this.options[0]
    );
  }
}
