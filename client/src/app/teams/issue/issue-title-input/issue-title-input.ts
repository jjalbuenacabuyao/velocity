import {
  Component,
  ElementRef,
  effect,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { whitespace } from '@_shared/validators';

@Component({
  selector: 'vel-issue-title-input',
  imports: [HlmInputImports, HlmFieldImports, FormField],
  templateUrl: './issue-title-input.html',
  styleUrl: './issue-title-input.css',
})
export class IssueTitleInput {
  readonly title = input.required<string>();
  readonly titleChanged = output<string>();

  private readonly textarea =
    viewChild.required<ElementRef<HTMLTextAreaElement>>('titleInput');

  readonly model = linkedSignal(() => ({
    title: this.title(),
  }));

  readonly form = form(this.model, (schemaPath) => {
    required(schemaPath.title);
    whitespace(schemaPath.title);
  });

  private readonly autoResize = effect(() => {
    this.form.title().value();
    const el = this.textarea().nativeElement;
    queueMicrotask(() => this.grow(el));
  });

  private grow(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  /** Enter and Escape both leave the field, which saves it. */
  commit(event: Event, el: HTMLTextAreaElement) {
    event.preventDefault();
    // A surrounding dialog would otherwise close on the same Escape.
    event.stopPropagation();
    el.blur();
  }

  sanitizePaste(event: ClipboardEvent, el: HTMLTextAreaElement) {
    event.preventDefault();
    const text = (event.clipboardData?.getData('text') ?? '').replace(
      /[\r\n]+/g,
      ' ',
    );
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.setRangeText(text, start, end, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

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

    this.titleChanged.emit(value);
  }
}
