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
import { whitespace } from '../../../libs/validators';

@Component({
  selector: 'vel-team-name-input',
  imports: [HlmInputImports, HlmFieldImports, FormField],
  templateUrl: './team-name-input.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamNameInput {
  readonly name = input.required<string>();
  readonly nameChanged = output<string>();

  readonly model = linkedSignal(() => ({
    name: this.name(),
  }));

  readonly form = form(this.model, (schemaPath) => {
    required(schemaPath.name);
    whitespace(schemaPath.name);
  });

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
