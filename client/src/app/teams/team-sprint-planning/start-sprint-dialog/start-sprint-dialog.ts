import { Component, inject, input, linkedSignal, output } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { SprintMutation } from '@core/mutations';
import { Sprint } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

@Component({
  selector: 'vel-start-sprint-dialog',
  imports: [HlmButtonImports, HlmDialogImports],
  templateUrl: './start-sprint-dialog.html',
})
export class StartSprintDialog {
  private readonly sprintMutationService = inject(SprintMutation);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  /** The sprint to start. The dialog is open while there is one. */
  readonly sprint = input<Sprint | null>(null);
  readonly statusId = input<string | null>(null);
  readonly otherActive = input<Sprint | null>(null);
  readonly facts = input<string[]>([]);

  readonly closed = output();
  readonly finishOther = output();

  // The last sprint, so that its name stays while the dialog closes.
  protected readonly shown = linkedSignal<Sprint | null, Sprint | null>({
    source: this.sprint,
    computation: (sprint, previous) => sprint ?? previous?.value ?? null,
  });

  protected readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId(),
      this.teamId(),
      this.shown()?.id ?? '',
    ),
  }));

  // Also runs when the page closes it to finish another sprint first.
  protected onClosed() {
    if (this.sprint()) this.closed.emit();
  }

  protected start() {
    const sprint = this.sprint();
    const sprintStatusId = this.statusId();
    if (!sprint || !sprintStatusId) return;

    this.mutation.mutate(
      { sprintStatusId },
      {
        onSuccess: () => {
          toast.success(`Started ${sprint.title}`);
          this.closed.emit();
        },
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }
}
