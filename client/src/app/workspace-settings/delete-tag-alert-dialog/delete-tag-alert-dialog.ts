import { Component, computed, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { TagMutation } from '../../libs/mutations';
import { params } from '@signality/core';

@Component({
  selector: 'vel-delete-tag-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, NgIcon],
  templateUrl: './delete-tag-alert-dialog.html',
  styleUrl: './delete-tag-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteTagAlertDialog {
  private tagMutationService = inject(TagMutation);

  readonly tagId = input.required<string>();

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly tagMutation = injectMutation(() => ({
    ...this.tagMutationService.delete(this.workspaceId()!, this.tagId()),
  }));
}
