import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';

@Component({
  selector: 'vel-done-percentage-input',
  imports: [HlmInputGroupImports],
  templateUrl: './done-percentage-input.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonePercentageInput {
  readonly donePercentage = input.required<number>();
  readonly readOnly = input(false);
  readonly donePercentageChanged = output<number>();

  protected readonly draft = signal('0');
  private readonly pendingValue = signal<number | null>(null);

  private readonly syncDraft = effect(() => {
    const donePercentage = this.donePercentage();
    untracked(() => {
      this.draft.set(String(donePercentage));
      this.pendingValue.set(null);
    });
  });

  protected updateDraft(event: Event) {
    this.draft.set((event.target as HTMLInputElement).value);
    this.pendingValue.set(null);
  }

  protected commit() {
    const value = Number(this.draft().trim());
    if (
      this.draft().trim() === '' ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 100
    ) {
      this.revert();
      return;
    }

    this.draft.set(String(value));
    if (value === this.donePercentage() || value === this.pendingValue()) {
      return;
    }

    this.pendingValue.set(value);
    this.donePercentageChanged.emit(value);
  }

  protected commitAndBlur(event: Event) {
    this.commit();
    (event.target as HTMLInputElement).blur();
  }

  private revert() {
    this.draft.set(String(this.donePercentage()));
    this.pendingValue.set(null);
  }
}
