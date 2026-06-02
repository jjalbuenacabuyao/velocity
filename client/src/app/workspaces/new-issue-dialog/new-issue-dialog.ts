import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { Editor } from '../../libs/ui/editor/editor';
import { form, required, FormField, FormRoot } from '@angular/forms/signals';
import { whitespace } from '../../libs/validators';
import { StatusSelection } from '../../libs/ui/status-selection/status-selection';

@Component({
  selector: 'vel-new-issue-dialog',
  imports: [HlmDialogImports, HlmButtonImports, HlmFieldImports, HlmLabelImports, HlmInputImports, HlmTextareaImports, Editor, FormField, FormRoot, StatusSelection],
  templateUrl: './new-issue-dialog.html',
  styleUrl: './new-issue-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewIssueDialog {
  private readonly dialog = viewChild.required(HlmDialog);

  readonly newIssueModel = signal({
    title: '',
    description: ''
  });

  readonly newIssueForm = form(this.newIssueModel, (schema) => {
    required(schema.title, {
      message: "Title is required"
    });
    whitespace(schema.title, {
      message: 'Title must not be a whitespace',
    });
    required(schema.description, {
      message: "Description is required"
    });
    whitespace(schema.description, {
      message: "Description must not be a whitespace"
    });
  })

  open() {
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }
}
