import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { TeamMemberMutation } from '../../../libs/mutations';
import { WorkspaceMember } from '../../../libs/types';
import { UserAvatar } from '../../../libs/ui/user-avatar/user-avatar';

// A + button that opens a multi-select popover to add several workspace members
// to the team at once. Every selected user is added with the member role.
@Component({
  selector: 'vel-add-team-member-popover',
  imports: [HlmComboboxImports, HlmButtonImports, NgIcon, UserAvatar],
  templateUrl: './add-team-member-popover.html',
  providers: [provideIcons({ lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddTeamMemberPopover {
  private readonly teamMemberMutationService = inject(TeamMemberMutation);

  readonly eligibleMembers = input<WorkspaceMember[]>([]);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly selected = signal<WorkspaceMember[]>([]);

  // Popover open/closed is controlled so "Add" can close it after saving, and
  // any other close (outside click, Escape) cancels without saving.
  readonly popoverState = signal<'open' | 'closed'>('closed');

  protected onPopoverStateChange(state: 'open' | 'closed') {
    this.popoverState.set(state);
    // Closing cancels the operation; "Add" saves before it closes, so a stray
    // reset here is harmless (the selection was already captured).
    if (state === 'closed') this.reset();
  }

  private reset() {
    this.selected.set([]);
  }

  readonly mutation = injectMutation(() => ({
    ...this.teamMemberMutationService.add(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  }));

  protected memberName(member: WorkspaceMember) {
    return `${member.firstName} ${member.lastName}`.trim() || member.email;
  }

  protected readonly sameMember = (
    a: WorkspaceMember,
    b: WorkspaceMember | null | undefined,
  ) => a.id === b?.id;

  protected selectMembers(members: WorkspaceMember[] | null | undefined) {
    this.selected.set(members ?? []);
  }

  // Save each selected user as a member, then close the popover. Roles can be
  // changed later from the team member list when needed.
  protected async add() {
    const toAdd = this.selected();
    if (toAdd.length === 0) return;

    this.popoverState.set('closed');
    this.reset();
    await Promise.all(
      toAdd.map((member) =>
        this.mutation.mutateAsync({ userId: member.id, role: 'member' }),
      ),
    );
  }
}
