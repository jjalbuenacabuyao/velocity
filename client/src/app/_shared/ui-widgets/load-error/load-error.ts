import { booleanAttribute, Component, input, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

/** What a `@defer` or `@boundary` block shows in place of a part that failed. */
@Component({
  selector: 'vel-load-error',
  imports: [HlmButtonImports],
  template: `
    <p>{{ message() }}</p>
    @if (retryable()) {
      <button
        hlmBtn
        type="button"
        size="sm"
        variant="outline"
        (click)="retry.emit()"
      >
        Try again
      </button>
    }
  `,
  host: {
    class: 'text-destructive flex flex-wrap items-center gap-2 text-sm',
    role: 'alert',
  },
})
export class LoadError {
  readonly message = input.required<string>();
  readonly retryable = input(false, { transform: booleanAttribute });

  readonly retry = output<void>();
}
