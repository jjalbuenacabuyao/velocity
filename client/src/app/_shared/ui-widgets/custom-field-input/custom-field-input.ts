import {
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleDashed } from '@ng-icons/lucide';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { CustomField, CustomFieldOption } from '@_shared/types';
import { colorMapping, customFieldTypeMeta } from '@_shared/utils';
import { nextControlId } from '@_shared/utils/control-id';
import { DateSelection } from '../date-selection/date-selection';

/** Shows an issue's value for a custom field, and changes it. */
@Component({
  selector: 'vel-custom-field-input',
  imports: [
    DateSelection,
    HlmCheckboxImports,
    HlmComboboxImports,
    HlmInputImports,
    NgIcon,
  ],
  templateUrl: './custom-field-input.html',
})
export class CustomFieldInput {
  readonly field = input.required<CustomField>();
  readonly value = input<string | null>(null);
  readonly plain = input(false);

  /** The new value, or null once it has none. */
  readonly changed = output<string | null>();

  protected readonly controlId = nextControlId('custom-field');
  protected readonly noneIcon = lucideCircleDashed;
  protected readonly dotClass = colorMapping;

  protected readonly typeIcon = computed(
    () => customFieldTypeMeta[this.field().type].icon,
  );
  protected readonly selectedOption = linkedSignal<CustomFieldOption | null>(
    () =>
      this.field().options.find((option) => option.id === this.value()) ?? null,
  );

  protected selectOption(option: CustomFieldOption | null | undefined) {
    this.selectedOption.set(option ?? null);
    this.save(option?.id ?? null);
  }

  protected commit(input: HTMLInputElement) {
    if (input.validity.badInput) {
      input.value = this.value() ?? '';
      return;
    }

    const value = input.value.trim();
    input.value = value;
    this.save(value || null);
  }

  // On Escape, a dialog around it would otherwise close.
  protected leave(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    (event.target as HTMLInputElement).blur();
  }

  protected save(value: string | null) {
    if (value !== (this.value() || null)) this.changed.emit(value);
  }
}
