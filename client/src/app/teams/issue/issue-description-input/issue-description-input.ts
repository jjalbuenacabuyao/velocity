import { Component, input, output } from '@angular/core';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { HlmFieldImports } from '@spartan-ng/helm/field';

@Component({
  selector: 'vel-issue-description-input',
  imports: [Editor, HlmFieldImports],
  templateUrl: './issue-description-input.html',
  styleUrl: './issue-description-input.css',
})
export class IssueDescriptionInput {
  readonly description = input.required<string>();

  readonly descriptionChanged = output<string>();

  emitDescriptionChanged(value: string) {
    if (value === this.description()) return;
    this.descriptionChanged.emit(value);
  }
}
