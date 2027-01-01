import {
  booleanAttribute,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideLock, lucideUsers } from '@ng-icons/lucide';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { PageEditors } from '@_shared/types';

const ICONS = { everyone: lucideUsers, creator: lucideLock };

/** Chooses who may edit a page. Put a label on it with `controlId`. */
@Component({
  selector: 'vel-page-editors-selection',
  imports: [HlmSelectImports, NgIcon],
  templateUrl: './page-editors-selection.html',
})
export class PageEditorsSelection {
  readonly controlId = input.required<string>();
  readonly editableBy = input.required<PageEditors>();
  /** Who the creator is to the person choosing: "you", or their name. */
  readonly creator = input('you');
  /** Without a border, for a line of text. */
  readonly plain = input(false, { transform: booleanAttribute });

  readonly picked = output<PageEditors>();

  protected readonly options = ['everyone', 'creator'] as const;
  protected readonly labels = computed(() => ({
    everyone: 'Everyone can edit',
    creator: `Only ${this.creator()} can edit`,
  }));
  protected readonly labelOf = (editors: PageEditors) => this.labels()[editors];
  protected readonly iconOf = (editors: PageEditors) => ICONS[editors];

  protected pick(editors: PageEditors | null | undefined) {
    if (editors && editors !== this.editableBy()) this.picked.emit(editors);
  }
}
