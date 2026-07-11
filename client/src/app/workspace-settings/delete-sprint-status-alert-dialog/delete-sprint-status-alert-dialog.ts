import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { SprintStatusMutation } from '../../libs/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { params } from '@signality/core';

@Component({
  selector: 'vel-delete-sprint-status-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, NgIcon],
  templateUrl: './delete-sprint-status-alert-dialog.html',
  styleUrl: './delete-sprint-status-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteSprintStatusAlertDialog {
  private sprintStatusMutationService = inject(SprintStatusMutation);

  readonly sprintStatusId = input.required<string>();

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly sprintStatusMutation = injectMutation(() => ({
    ...this.sprintStatusMutationService.delete(
      this.workspaceId()!,
      this.sprintStatusId(),
    ),
  }));
}
