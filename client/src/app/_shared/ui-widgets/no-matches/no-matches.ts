import { Component, input, output } from '@angular/core';
import { lucideSearchX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { EmptyState } from '../empty-state/empty-state';

@Component({
  selector: 'vel-no-matches',
  imports: [EmptyState, HlmButtonImports],
  template: `
    <vel-empty-state
      description="Try a different search."
      [title]="'No ' + things() + ' match “' + search().trim() + '”'"
      [icon]="icon"
    >
      <button
        hlmBtn
        type="button"
        size="sm"
        variant="outline"
        (click)="cleared.emit()"
      >
        Clear search
      </button>
    </vel-empty-state>
  `,
})
export class NoMatches {
  /** What the list holds, such as "projects". */
  readonly things = input.required<string>();
  readonly search = input.required<string>();
  readonly cleared = output<void>();

  protected readonly icon = lucideSearchX;
}
