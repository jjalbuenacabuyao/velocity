import { Component, input, output } from '@angular/core';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

@Component({
  selector: 'vel-team-description-input',
  imports: [LoadError, Editor, HlmFieldImports],
  templateUrl: './team-description-input.html',
})
export class TeamDescriptionInput {
  readonly description = input.required<string>();
  readonly disabled = input(false);

  readonly descriptionChanged = output<string>();

  emitDescriptionChanged(value: string) {
    if (value === this.description()) return;
    this.descriptionChanged.emit(value);
  }
}
