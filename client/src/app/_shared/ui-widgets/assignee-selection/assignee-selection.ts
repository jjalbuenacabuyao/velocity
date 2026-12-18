import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { UserQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { User } from '@_shared/types';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { NgIcon } from '@ng-icons/core';
import { lucideUserCircle } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';
import { UserAvatar } from '../user-avatar/user-avatar';

import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-assignee-selection',
  imports: [
    HlmComboboxImports,
    HlmButtonImports,
    HlmFieldImports,
    NgIcon,
    HlmTooltipImports,
    UserAvatar,
  ],
  templateUrl: './assignee-selection.html',
  styleUrl: './assignee-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssigneeSelection implements FormValueControl<string | null> {
  protected readonly controlId = nextControlId('assignee');

  readonly assigneeId = input<string | null>(null);
  readonly iconOnly = input(false);
  readonly plain = input(false);
  readonly align = input<'start' | 'end'>('end');
  readonly block = input(false);

  private userQuery = inject(UserQuery);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  protected readonly noAssigneeIcon = lucideUserCircle;

  readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly members = this.membersQuery.data;

  readonly selectedMember = signal<User | null>(null);
  readonly value = model<string | null>(null);
  readonly memberIdChanged = output<string | null>();

  private readonly setDefaultAssignee = effect(() => {
    const assigneeId = this.assigneeId();
    if (!assigneeId) {
      this.selectedMember.set(null);
      this.value.set(null);
      return;
    }

    if (this.membersQuery.isPending()) return;

    const members = this.members();
    if (!members) return;

    const assignee = members.find((m) => m.id === assigneeId);
    if (!assignee || untracked(this.selectedMember)?.id === assignee.id) return;

    this.selectedMember.set(assignee);
    this.value.set(assignee.id);
  });

  selectMember(member: User | null | undefined) {
    const selectedMemberId = member?.id ?? null;
    const selectedMember = member ?? null;

    this.selectedMember.set(selectedMember);
    this.value.set(selectedMemberId);
    this.memberIdChanged.emit(selectedMemberId);
  }
}
