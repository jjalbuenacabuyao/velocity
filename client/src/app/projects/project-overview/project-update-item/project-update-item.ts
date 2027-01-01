import {
  afterRenderEffect,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucidePencil } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { DateTime } from 'luxon';
import { ProjectUpdateMutation } from '@core/mutations';
import { ProjectUpdate } from '@_shared/types';
import { CodeBlockActions } from '@_shared/ui-widgets/code-block-actions/code-block-actions';
import { ConfirmDelete } from '@_shared/ui-widgets/confirm-delete/confirm-delete';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { ProjectHealthBadge } from '@_shared/ui-widgets/project-health/project-health';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { ProjectHealthSelection } from '../project-health-selection/project-health-selection';

@Component({
  selector: 'vel-project-update-item',
  imports: [
    CodeBlockActions,
    ConfirmDelete,
    Editor,
    HlmButtonImports,
    HlmTooltipImports,
    LoadError,
    NgIcon,
    ProjectHealthBadge,
    ProjectHealthSelection,
    SlashCommandMenu,
    UserAvatar,
  ],
  templateUrl: './project-update-item.html',
})
export class ProjectUpdateItem {
  readonly workspaceId = input.required<string>();
  readonly update = input.required<ProjectUpdate>();
  readonly isOwn = input(false);
  /** Whether the user runs the project, and so may delete anyone's update. */
  readonly canManage = input(false);

  private readonly projectUpdateMutation = inject(ProjectUpdateMutation);
  private readonly editBox = viewChild(Editor);

  protected readonly editIcon = lucidePencil;

  protected readonly editing = signal(false);
  protected readonly draft = signal('');
  protected readonly health = linkedSignal(() => this.update().health);

  protected readonly authorName = computed(() => {
    const { firstName, lastName } = this.update().createdBy;

    return `${firstName} ${lastName}`;
  });

  // After render, so that the box already holds the update's text.
  private readonly focusEditBox = afterRenderEffect(() => {
    const editor = this.editBox();
    untracked(() => editor?.focusAtEnd());
  });

  protected readonly saveMutation = injectMutation(() =>
    this.projectUpdateMutation.save(
      this.workspaceId(),
      this.update().projectId,
      this.update().id,
    ),
  );
  protected readonly deleteMutation = injectMutation(() =>
    this.projectUpdateMutation.delete(
      this.workspaceId(),
      this.update().projectId,
    ),
  );

  protected relativeTime() {
    return DateTime.fromISO(this.update().createdAt).toRelative();
  }

  protected startEdit() {
    this.draft.set(this.update().content);
    this.health.set(this.update().health);
    this.editing.set(true);
  }

  protected save() {
    if (this.saveMutation.isPending()) return;

    this.saveMutation.mutate(
      { health: this.health(), content: this.draft() },
      { onSuccess: () => this.editing.set(false) },
    );
  }
}
