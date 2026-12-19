import {
  ChangeDetectionStrategy,
  Component,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { whitespace } from '@_shared/validators';

@Component({
  selector: 'vel-project-name-input',
  imports: [HlmInputImports, HlmFieldImports, FormField],
  templateUrl: './project-name-input.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectNameInput {
  readonly name = input.required<string>();
  readonly nameChanged = output<string>();

  readonly model = linkedSignal(() => ({
    name: this.name(),
  }));

  readonly form = form(this.model, (schemaPath) => {
    required(schemaPath.name);
    whitespace(schemaPath.name);
  });

  commit(event: Event, el: HTMLInputElement) {
    event.preventDefault();
    // A surrounding dialog would otherwise close on the same Escape.
    event.stopPropagation();
    el.blur();
  }

  editName() {
    const value = this.form.name().value();
    if (value === this.name()) {
      return;
    }

    if (this.form().invalid()) {
      this.model.set({ name: this.name() });
      return;
    }

    this.nameChanged.emit(value);
  }
}
