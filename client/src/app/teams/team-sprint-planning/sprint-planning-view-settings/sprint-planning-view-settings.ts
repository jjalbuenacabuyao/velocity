import { Component, model } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideEye, lucideEyeOff, lucideSettings } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import {
  DEFAULT_SPRINT_PLANNING_FIELDS,
  SPRINT_PLANNING_FIELD_META,
  SprintPlanningFieldConfig,
  SprintPlanningFieldId,
} from '../sprint-planning-field-config';

@Component({
  selector: 'vel-sprint-planning-view-settings',
  imports: [HlmButtonImports, NgIcon, HlmPopoverImports],
  templateUrl: './sprint-planning-view-settings.html',
  styleUrl: './sprint-planning-view-settings.css',
  viewProviders: [
    provideIcons({
      lucideSettings,
      lucideEye,
      lucideEyeOff,
    }),
  ],
})
export class SprintPlanningViewSettings {
  readonly fields = model<SprintPlanningFieldConfig[]>(
    DEFAULT_SPRINT_PLANNING_FIELDS,
  );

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
