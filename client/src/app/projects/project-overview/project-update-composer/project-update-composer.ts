import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ProjectUpdateMutation } from '@core/mutations';
import { ProjectHealth } from '@_shared/types';
import { ComposerCard } from '@_shared/ui-widgets/composer-card/composer-card';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { ProjectHealthSelection } from '../project-health-selection/project-health-selection';

/** Posts an update on the project. */
@Component({
  selector: 'vel-project-update-composer',
  imports: [
    ComposerCard,
    Editor,
    HlmButtonImports,
    LoadError,
    ProjectHealthSelection,
    SlashCommandMenu,
  ],
  templateUrl: './project-update-composer.html',
})
export class ProjectUpdateComposer {
  readonly workspaceId = input.required<string>();
  readonly projectId = input.required<string>();
  /** What the latest update said, which the next one starts from. */
  readonly latestHealth = input<ProjectHealth>();

  private readonly projectUpdateMutation = inject(ProjectUpdateMutation);
  private readonly editor = viewChild(Editor);

  protected readonly draft = linkedSignal({
    source: this.projectId,
    computation: () => '',
  });
  protected readonly picked = linkedSignal<string, ProjectHealth | null>({
    source: this.projectId,
    computation: () => null,
  });
  protected readonly health = computed(
    () => this.picked() ?? this.latestHealth() ?? 'on_track',
  );

  // A note isn't needed to say that the health has changed.
  protected readonly canPost = computed(
    () => this.draft() !== '' || this.health() !== this.latestHealth(),
  );

  protected readonly createMutation = injectMutation(() =>
    this.projectUpdateMutation.save(this.workspaceId(), this.projectId()),
  );

  protected post() {
    if (!this.canPost() || this.createMutation.isPending()) return;

    this.createMutation.mutate(
      { health: this.health(), content: this.draft() },
      {
        onSuccess: () => {
          this.draft.set('');
          this.picked.set(null);
          this.editor()?.clear();
        },
      },
    );
  }
}
