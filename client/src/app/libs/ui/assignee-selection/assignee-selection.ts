import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { UserQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { User } from '../../types';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { NgIcon } from '@ng-icons/core';
import { lucideUserCircle } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { RouteParams } from '../../store';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

@Component({
  selector: 'vel-assignee-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon, HlmTooltipImports],
  templateUrl: './assignee-selection.html',
  styleUrl: './assignee-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssigneeSelection implements FormValueControl<string | null> {
  readonly iconOnly = input(false);

  private routeParams = inject(RouteParams);
  private userQuery = inject(UserQuery);

  private readonly workspaceId = this.routeParams.workspaceId;
  protected readonly noAssigneeIcon = lucideUserCircle;

  readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly members = this.membersQuery.data;

  readonly selectedMember = signal<User | null>(null);
  readonly value = model<string | null>(null); // for signal form
  readonly memberIdChanged = output<string | null>();

  private emitOutputOnSelectedMemberChange = effect(() => {
    const selectedMemberId = this.selectedMember() ? this.selectedMember()!.id : null;
    this.value.update(() => selectedMemberId);
    this.memberIdChanged.emit(selectedMemberId);
  });
}
