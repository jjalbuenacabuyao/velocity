import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { whitespace } from '@_shared/validators';
import { PageMutation } from '@core/mutations';

const EMPTY_PAGE: { title: string } = { title: '' };

@Component({
  selector: 'vel-new-page-popover',
  imports: [
    HlmButtonImports,
    HlmIconImports,
    HlmInputImports,
    HlmFieldImports,
    HlmPopoverImports,
    NgIcon,
    FormField,
    FormRoot,
  ],
  templateUrl: './new-page-popover.html',
  providers: [provideIcons({ lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewPagePopover {
  private readonly pageMutationService = inject(PageMutation);
  private readonly router = inject(Router);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId?: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  /** Absent on the workspace-level route — which is exactly what makes the
   * new page a workspace page rather than a team one. */
  private readonly teamId = computed(() => this.routeParams().teamId ?? null);

  readonly popoverState = signal<BrnDialogState | null>(null);

  readonly pageModel = signal({ ...EMPTY_PAGE });

  readonly pageForm = form(this.pageModel, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
    whitespace(schemaPath.title, { message: 'Title cannot be an empty space' });
  });

  readonly mutation = injectMutation(() => ({
    ...this.pageMutationService.create(this.workspaceId() ?? '', this.teamId()),
  }));

  reset() {
    this.pageForm().reset({ ...EMPTY_PAGE });
  }

  submit(event: SubmitEvent) {
    event.preventDefault();
    if (this.pageForm().invalid()) return;

    this.mutation.mutate(
      { title: this.pageModel().title.trim() },
      {
        onSuccess: (page) => {
          this.popoverState.set('closed');
          this.reset();
          // Straight into the editor — a page is created to be written in.
          this.router.navigate([...this.listRoute(), page.id]);
        },
      },
    );
  }

  private listRoute() {
    const teamId = this.teamId();

    return teamId === null
      ? ['/workspaces', this.workspaceId(), 'pages']
      : ['/workspaces', this.workspaceId(), 'teams', teamId, 'pages'];
  }
}
