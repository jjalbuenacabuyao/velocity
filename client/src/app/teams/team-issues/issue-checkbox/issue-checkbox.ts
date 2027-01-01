import { Component, input, output } from '@angular/core';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';

/**
 * Ticks an issue in a view. It stays out of sight until the `group/issue`
 * element around it is hovered, or another issue is ticked.
 */
@Component({
  selector: 'vel-issue-checkbox',
  imports: [HlmCheckboxImports],
  templateUrl: './issue-checkbox.html',
  host: { class: 'flex shrink-0' },
})
export class IssueCheckbox {
  readonly issueKey = input.required<string>();
  readonly selected = input.required<boolean>();
  readonly selecting = input.required<boolean>();
  /** Whether Shift was held, to tick the issues in between too. */
  readonly toggled = output<boolean>();
}
