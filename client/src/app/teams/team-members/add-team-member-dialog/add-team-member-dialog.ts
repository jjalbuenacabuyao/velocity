import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { TeamMemberMutation } from '../../../libs/mutations';
import { WorkspaceMember } from '../../../libs/types';
import { UserAvatar } from '../../../libs/ui/user-avatar/user-avatar';

@Component({
  selector: 'vel-add-team-member-dialog',
  imports: [
    HlmButtonImports,
    HlmComboboxImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmIconImports,
    NgIcon,
    UserAvatar,
  ],
  templateUrl: './add-team-member-dialog.html',
  styleUrl: './add-team-member-dialog.css',
  providers: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddTeamMemberDialog {
  private readonly teamMemberMutationService = inject(TeamMemberMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly eligibleMembers = input<WorkspaceMember[]>([]);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly selectedMember = signal<WorkspaceMember | null>(null);

  readonly mutation = injectMutation(() => ({
    ...this.teamMemberMutationService.add(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  }));

  readonly errorMessage = computed(() => {
    const error = this.mutation.error() as {
      error?: { error?: string };
    } | null;
    return error?.error?.error ?? null;
  });

  memberName(member: WorkspaceMember) {
    return `${member.firstName} ${member.lastName}`.trim() || member.email;
  }

  open() {
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  selectMember(member: WorkspaceMember | null | undefined) {
    this.selectedMember.set(member ?? null);
  }

  submit() {
    const member = this.selectedMember();
    if (!member) return;

    this.mutation.mutate(
      { userId: member.id },
      {
        onSuccess: () => {
          this.close();
          this.selectedMember.set(null);
        },
      },
    );
  }
}
