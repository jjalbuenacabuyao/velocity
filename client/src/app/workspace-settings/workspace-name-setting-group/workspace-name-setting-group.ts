import { Component, input, linkedSignal, output } from '@angular/core';
import { SettingItem } from '../setting-wrapper/setting-item';
import { SettingGroup } from '../setting-group/setting-group';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { form, minLength, required, FormField } from '@angular/forms/signals';
import { whitespace } from '@_shared/validators';

@Component({
  selector: 'vel-workspace-name-setting-group',
  imports: [SettingItem, SettingGroup, HlmInputImports, FormField],
  templateUrl: './workspace-name-setting-group.html',
  styleUrl: './workspace-name-setting-group.css',
})
export class WorkspaceNameSettingGroup {
  readonly name = input.required<string>();
  readonly nameChanged = output<string>();

  readonly model = linkedSignal(() => ({
    name: this.name(),
  }));

  form = form(this.model, (schemaPath) => {
    required(schemaPath.name, {
      message: 'Name is required',
    });
    whitespace(schemaPath.name);
    minLength(schemaPath.name, 3, {
      message: 'Must be at least 3 characters',
    });
  });

  commit(event: Event, el: HTMLInputElement) {
    event.preventDefault();
    el.blur();
  }

  save() {
    const value = this.form.name().value();
    if (value === this.name() || this.form().invalid()) return;

    this.nameChanged.emit(value);
  }
}
