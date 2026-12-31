import {
  Component,
  computed,
  ElementRef,
  effect,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { form, FormField, readonly, required } from '@angular/forms/signals';
import { elementSize } from '@signality/core/elements';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { nextControlId } from '@_shared/utils/control-id';
import { whitespace } from '@_shared/validators';

@Component({
  selector: 'vel-title-input',
  imports: [HlmInputImports, HlmFieldImports, FormField],
  templateUrl: './title-input.html',
  styleUrl: './title-input.css',
})
export class TitleInput {
  protected readonly controlId = nextControlId('title');

  readonly title = input.required<string>();
  readonly label = input('Title');
  readonly readonly = input(false);
  readonly titleChanged = output<string>();

  private readonly textarea =
    viewChild<ElementRef<HTMLTextAreaElement>>('titleInput');

  readonly model = linkedSignal(() => ({
    title: this.title(),
  }));

  readonly form = form(this.model, (schemaPath) => {
    required(schemaPath.title);
    whitespace(schemaPath.title);
    readonly(schemaPath.title, () => this.readonly());
  });

  private readonly size = elementSize(this.textarea);
  // Width alone: growing changes the height, which mustn't run this again.
  private readonly width = computed(() => this.size().width);

  private readonly autoResize = effect(() => {
    this.form.title().value();
    this.width();
    const el = this.textarea()?.nativeElement;
    if (el) queueMicrotask(() => this.grow(el));
  });

  private grow(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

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
