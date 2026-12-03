import { Component, input, output, viewChild } from '@angular/core';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { HlmFieldImports } from '@spartan-ng/helm/field';

@Component({
  selector: 'vel-issue-description-input',
  imports: [Editor, SlashCommandMenu, HlmFieldImports],
  templateUrl: './issue-description-input.html',
  styleUrl: './issue-description-input.css',
})
export class IssueDescriptionInput {
  readonly description = input.required<string>();

  readonly descriptionChanged = output<string>();

  private readonly editor = viewChild.required(Editor);

  emitDescriptionChanged(value: string) {
    if (value === this.description()) return;
    this.descriptionChanged.emit(value);
  }

  /** Escape leaves the field, which saves it like clicking away does. */
  leaveEditor(event: Event) {
    // A surrounding dialog would otherwise close on the same Escape.
    event.stopPropagation();
    this.editor().blurEditor();
  }
}
