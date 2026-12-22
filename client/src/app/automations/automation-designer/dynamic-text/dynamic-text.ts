import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBraces } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { DynamicToken, tokensFor } from '../../automation-catalog';
import { FlowDraft } from '../flow-draft';

/**
 * A text field that can hold dynamic content: values of the issue, like its
 * key, filled in when the automation runs.
 */
@Component({
  selector: 'vel-dynamic-text',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmInputImports,
    HlmTextareaImports,
  ],
  templateUrl: './dynamic-text.html',
  styleUrl: './dynamic-text.css',
  providers: [provideIcons({ lucideBraces })],
})
export class DynamicText {
  private readonly draft = inject(FlowDraft);

  readonly value = model('');
  readonly inputId = input.required<string>();
  readonly multiline = input(false);
  readonly placeholder = input('');

  private readonly field =
    viewChild<ElementRef<HTMLInputElement | HTMLTextAreaElement>>('field');

  protected readonly groups = computed(() => {
    const groups = new Map<string, DynamicToken[]>();
    for (const token of tokensFor(this.draft.trigger().type)) {
      groups.set(token.group, [...(groups.get(token.group) ?? []), token]);
    }

    return [...groups].map(([name, tokens]) => ({ name, tokens }));
  });

  /** Puts the token where the caret was, or at the end. */
  insert(token: DynamicToken) {
    const element = this.field()?.nativeElement;
    const text = this.value();
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    const inserted = `{{${token.token}}}`;

    this.value.set(text.slice(0, start) + inserted + text.slice(end));

    requestAnimationFrame(() => {
      if (!element) return;
      element.focus();
      const caret = start + inserted.length;
      element.setSelectionRange(caret, caret);
    });
  }
}
