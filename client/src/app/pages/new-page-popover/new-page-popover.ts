import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { ButtonVariants, HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import type { BrnPopoverAlign } from '@spartan-ng/brain/popover';
import { injectMutation } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { whitespace } from '@_shared/validators';
import { PageMutation } from '@core/mutations';
import { PageEditors } from '@_shared/types';
import { PageEditorsSelection } from '../page-editors-selection/page-editors-selection';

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
    PageEditorsSelection,
    FormField,
    FormRoot,
  ],
  templateUrl: './new-page-popover.html',
  providers: [provideIcons({ lucidePlus })],
})
export class NewPagePopover {
  private readonly pageMutationService = inject(PageMutation);
  private readonly router = inject(Router);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId?: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  protected readonly teamId = computed(() => this.routeParams().teamId ?? null);

  readonly align = input<BrnPopoverAlign>('end');
  readonly variant = input<ButtonVariants['variant']>('default');

  readonly popoverState = signal<BrnDialogState | null>(null);

  readonly pageModel = signal({ ...EMPTY_PAGE });
  protected readonly editableBy = signal<PageEditors>('everyone');

  readonly pageForm = form(this.pageModel, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
    whitespace(schemaPath.title, { message: 'Title cannot be an empty space' });
  });

  readonly mutation = injectMutation(() => ({
    ...this.pageMutationService.create(this.workspaceId() ?? '', this.teamId()),
  }));

  reset() {
    this.pageForm().reset({ ...EMPTY_PAGE });
    this.editableBy.set('everyone');
  }

  submit(event: SubmitEvent) {
    event.preventDefault();
    if (this.pageForm().invalid()) return;

    const title = this.pageModel().title.trim();
    const editableBy = this.editableBy();

    this.mutation.mutate(
      editableBy === 'everyone' ? { title } : { title, editableBy },
      {
        onSuccess: (page) => {
          this.popoverState.set('closed');
          this.reset();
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
