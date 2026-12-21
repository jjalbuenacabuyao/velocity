import { Component, input, linkedSignal, output } from '@angular/core';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';

@Component({
  selector: 'vel-sprint-capacity-input',
  imports: [HlmInputGroupImports],
  templateUrl: './sprint-capacity-input.html',
  styleUrl: './sprint-capacity-input.css',
})
export class SprintCapacityInput {
  readonly capacity = input.required<number | null>();
  readonly readonly = input(false);
  readonly capacityChanged = output<number | null>();

  protected readonly draft = linkedSignal(() => String(this.capacity() ?? ''));

  protected updateDraft(event: Event) {
    this.draft.set((event.target as HTMLInputElement).value);
  }

  // Escape saves as Enter does: both leave the field, which commits it.
  protected leave(event: Event) {
    // A surrounding sheet would otherwise close on the same Escape.
    event.stopPropagation();
    (event.target as HTMLInputElement).blur();
  }

  protected commit(input: HTMLInputElement) {
    // A number field reports what it can't read as an empty value.
    const typed = input.validity.badInput ? 'invalid' : this.draft().trim();
    const value = typed === '' ? null : Number(typed);

    if (value !== null && (!Number.isInteger(value) || value < 0)) {
      this.draft.set(String(this.capacity() ?? ''));
      input.value = this.draft();
      return;
    }

    if (value !== this.capacity()) this.capacityChanged.emit(value);
  }
}
