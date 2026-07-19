import { Component, input, linkedSignal } from '@angular/core';
import { SettingItem } from '../setting-wrapper/setting-item';
import { SettingGroup } from '../setting-group/setting-group';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { form, minLength, required, FormField } from '@angular/forms/signals';

@Component({
  selector: 'vel-workspace-name-setting-group',
  imports: [SettingItem, SettingGroup, HlmInputImports, FormField],
  templateUrl: './workspace-name-setting-group.html',
  styleUrl: './workspace-name-setting-group.css',
})
export class WorkspaceNameSettingGroup {
  readonly name = input.required<string>();

  readonly model = linkedSignal(() => ({
    name: this.name(),
  }));

  form = form(this.model, (schemaPath) => {
    required(schemaPath.name, {
      message: 'Name is required',
    });
    minLength(schemaPath.name, 3, {
      message: 'Must be greater than 3 characters',
    });
  });

  save() {
    if (this.form().invalid()) return;

    // Implement updating
  }
}
