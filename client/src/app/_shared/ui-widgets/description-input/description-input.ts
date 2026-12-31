import { Component, input, output, viewChild } from '@angular/core';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { nextControlId } from '@_shared/utils/control-id';
import { MentionScope } from '@_shared/types';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

@Component({
  selector: 'vel-description-input',
  imports: [LoadError, Editor, SlashCommandMenu, HlmFieldImports],
  templateUrl: './description-input.html',
  styleUrl: './description-input.css',
})
export class DescriptionInput {
  protected readonly controlId = nextControlId('description');

  readonly description = input.required<string>();
  readonly placeholder = input('Add a description');
  readonly readonly = input(false);
  readonly mentionScope = input<MentionScope>();

  readonly descriptionChanged = output<string>();

  private readonly editor = viewChild.required(Editor);

  emitDescriptionChanged(value: string) {
    if (value === this.description()) return;
    this.descriptionChanged.emit(value);
  }

  leaveEditor(event: Event) {
    // A surrounding dialog would otherwise close on the same Escape.
    event.stopPropagation();
    this.editor().blurEditor();
  }
}
