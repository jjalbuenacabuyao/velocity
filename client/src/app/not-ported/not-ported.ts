import { ChangeDetectionStrategy, Component } from '@angular/core';
import { lucideConstruction } from '@ng-icons/lucide';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';

/** Stands in for a screen whose endpoints aren't on the new server yet. */
@Component({
  selector: 'vel-not-ported',
  imports: [EmptyState],
  templateUrl: './not-ported.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotPorted {
  protected readonly icon = lucideConstruction;
}
