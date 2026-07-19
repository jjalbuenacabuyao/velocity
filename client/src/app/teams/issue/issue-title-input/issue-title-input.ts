import { Component, input, linkedSignal, output } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { whitespace } from '../../../libs/validators';

@Component({
  selector: 'vel-issue-title-input',
  imports: [HlmInputImports, HlmFieldImports, FormField],
  templateUrl: './issue-title-input.html',
  styleUrl: './issue-title-input.css',
})
export class IssueTitleInput {
  readonly title = input.required<string>();
  readonly titleChanged = output<string>();

  readonly model = linkedSignal(() => ({
    title: this.title(),
  }));

  readonly form = form(this.model, (schemaPath) => {
    required(schemaPath.title);
    whitespace(schemaPath.title);
  });

  editTitle() {
    const value = this.form.title().value();
    if (value === this.title()) {
      return;
    }

    if (this.form().invalid()) {
      this.model.set({
        title: this.title(),
      });
      return;
    }

    this.titleChanged.emit(this.form.title().value());
  }
}
