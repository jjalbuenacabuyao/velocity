import { Component, computed, input, output } from '@angular/core';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { User } from '@_shared/types';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';

@Component({
  selector: 'vel-scrumsheet-owner-selection',
  imports: [HlmComboboxImports, UserAvatar],
  templateUrl: './scrumsheet-owner-selection.html',
})
export class ScrumsheetOwnerSelection {
  readonly owners = input.required<User[]>();
  readonly selected = input<User | null>(null);
  /** The signed-in user, who is listed first. */
  readonly userId = input.required<string>();

  readonly ownerChanged = output<User>();

  protected readonly choices = computed(() => {
    const isMe = (owner: User) => owner.id === this.userId();
    const owners = this.owners();

    return [...owners.filter(isMe), ...owners.filter((o) => !isMe(o))];
  });

  protected readonly nameOf = (owner: User) =>
    `${owner.firstName} ${owner.lastName}${owner.id === this.userId() ? ' (you)' : ''}`;

  protected readonly isSame = (a: User, b?: User | null) => a.id === b?.id;

  protected select(owner: User | null | undefined) {
    if (owner) this.ownerChanged.emit(owner);
  }
}
