import { Component, computed, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { PageMutation } from '@core/mutations';
import { PageAutosave } from '../page-autosave';
import { params } from '@signality/core';

@Component({
  selector: 'vel-delete-page-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, NgIcon],
  templateUrl: './delete-page-alert-dialog.html',
  styleUrl: './delete-page-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeletePageAlertDialog {
  private pageMutationService = inject(PageMutation);
  private readonly autosave = inject(PageAutosave);

  readonly pageId = input.required<string>();

  private routeParams = params<{ workspaceId: string; teamId?: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId ?? null);

  readonly pageMutation = injectMutation(() => {
    const pageId = this.pageId();
    const options = this.pageMutationService.delete(
      this.workspaceId() ?? '',
      pageId,
      this.teamId(),
    );

    return {
      ...options,
      onSuccess: (
        ...args: Parameters<NonNullable<typeof options.onSuccess>>
      ) => {
        // Nothing left to save into, so stop retrying.
        this.autosave.discard(pageId);
        return options.onSuccess?.(...args);
      },
    };
  });
}
