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
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { TeamMemberMutation } from '../../../libs/mutations';
import { TeamRole, WorkspaceMember } from '../../../libs/types';
import { UserAvatar } from '../../../libs/ui/user-avatar/user-avatar';

type RoleOption = { value: TeamRole; label: string; description: string };

// The role assigned to members added through this popover. Descriptions are
// shown so the person adding understands what access each grant confers.
export const TEAM_ROLE_OPTIONS: RoleOption[] = [
  {
    value: 'member',
    label: 'Member',
    description: 'Full access to this team’s issues, including dependencies.',
  },
  {
    value: 'lead',
    label: 'Lead',
    description: 'Everything a member can do, plus manage the team and sprints.',
  },
  {
    value: 'reporter',
    label: 'Reporter',
    description:
      'Can only view and edit issues they create; no dependency edits.',
  },
];

// A + button that opens a multi-select popover to add several workspace members
// to the team at once. Selection is committed on close (like vel-tag-picker).
@Component({
  selector: 'vel-add-team-member-popover',
  imports: [HlmComboboxImports, NgIcon, UserAvatar],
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

  protected readonly roleOptions = TEAM_ROLE_OPTIONS;
  readonly selectedRole = signal<TeamRole>('member');

  protected setRole(role: TeamRole) {
    this.selectedRole.set(role);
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

  // The endpoint adds one member per call, so add each selected member with the
  // chosen role.
  protected async commit() {
    const toAdd = this.selected();
    if (toAdd.length === 0) return;

    const role = this.selectedRole();
    this.selected.set([]);
    this.selectedRole.set('member');
    await Promise.all(
      toAdd.map((member) =>
        this.mutation.mutateAsync({ userId: member.id, role }),
      ),
    );
  }
}
