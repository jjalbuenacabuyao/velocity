import { ChangeDetectionStrategy, Component, effect, inject, output, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { WorkspaceQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { User } from '../../types';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { NgIcon } from '@ng-icons/core';
import { lucideUserCircle } from '@ng-icons/lucide';

@Component({
  selector: 'vel-assignee-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './assignee-selection.html',
  styleUrl: './assignee-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssigneeSelection {
  private activatedRoute = inject(ActivatedRoute);
  private workspaceQuery = inject(WorkspaceQuery);

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');
  protected readonly noAssigneeIcon = lucideUserCircle;
  readonly selectedMemberId = output<string | undefined>();

  readonly membersQuery = injectQuery(() => ({
    ...this.workspaceQuery.getWorkspaceMembers(this.workspaceId!)
  }));
  readonly members = this.membersQuery.data;

  readonly selectedMember = signal<User | null>(null);

  private emitOutputOnSelectedMemberChange = effect(() => {
    const selectedMember = this.selectedMember();
    this.selectedMemberId.emit(selectedMember?.id);
  })
}
