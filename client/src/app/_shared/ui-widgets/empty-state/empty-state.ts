import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';

// Shared empty-state placeholder for lists with no items. Wraps the hlm-empty
// primitives; project any action buttons (e.g. "New issue") as content.
@Component({
  selector: 'vel-empty-state',
  imports: [HlmEmptyImports, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './empty-state.html',
})
export class EmptyState {
  readonly icon = input<string | null>(null);
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
}
