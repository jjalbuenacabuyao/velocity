import { Component, model } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideEye,
  lucideEyeOff,
  lucideSettings,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueSortField } from '../../team-issues/team-issues-view-settings/issue-view-settings';
import {
  DEFAULT_SPRINT_PLANNING_FIELDS,
  SPRINT_PLANNING_FIELD_META,
  SprintPlanningFieldConfig,
  SprintPlanningFieldId,
} from '../sprint-planning-field-config';
import {
  DEFAULT_SPRINT_PLANNING_VIEW,
  SPRINT_PLANNING_GROUPINGS,
  SPRINT_PLANNING_SORTS,
  SprintPlanningGrouping,
  SprintPlanningView,
} from '../sprint-planning-view';

@Component({
  selector: 'vel-sprint-planning-view-settings',
  imports: [
    HlmButtonImports,
    NgIcon,
    HlmPopoverImports,
    HlmSelectImports,
    HlmTooltipImports,
  ],
  templateUrl: './sprint-planning-view-settings.html',
  styleUrl: './sprint-planning-view-settings.css',
  viewProviders: [
    provideIcons({
      lucideSettings,
      lucideArrowDown,
      lucideArrowUp,
      lucideEye,
      lucideEyeOff,
    }),
  ],
})
export class SprintPlanningViewSettings {
  readonly view = model<SprintPlanningView>(DEFAULT_SPRINT_PLANNING_VIEW);
  readonly fields = model<SprintPlanningFieldConfig[]>(
    DEFAULT_SPRINT_PLANNING_FIELDS,
  );

  protected readonly groupings = SPRINT_PLANNING_GROUPINGS;
  protected readonly sorts = SPRINT_PLANNING_SORTS;

  protected readonly groupingLabel = (value: SprintPlanningGrouping) =>
    this.groupings.find((option) => option.value === value)?.label ?? value;
  protected readonly sortLabel = (value: IssueSortField) =>
    this.sorts.find((option) => option.value === value)?.label ?? value;

  selectGrouping(grouping: SprintPlanningGrouping | null | undefined) {
    if (grouping) this.view.update((view) => ({ ...view, grouping }));
  }

  selectSortField(sortField: IssueSortField | null | undefined) {
    if (sortField) {
      this.view.update((view) => ({
        ...view,
        sortField,
        // Ranks only read one way.
        sortDirection: sortField === 'manual' ? 'asc' : view.sortDirection,
      }));
    }
  }

  toggleSortDirection() {
    this.view.update((view) => ({
      ...view,
      sortDirection: view.sortDirection === 'asc' ? 'desc' : 'asc',
    }));
  }

  fieldLabel(id: SprintPlanningFieldId) {
    return SPRINT_PLANNING_FIELD_META.get(id)?.label ?? id;
  }

  toggleField(id: SprintPlanningFieldId) {
    this.fields.update((fields) =>
      fields.map((field) =>
        field.id === id ? { ...field, visible: !field.visible } : field,
      ),
    );
  }
}
