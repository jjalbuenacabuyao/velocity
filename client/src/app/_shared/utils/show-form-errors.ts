import { FieldTree } from '@angular/forms/signals';

/** Shows what is wrong with a form, and focuses the first field that is. */
export function showFormErrors(form: FieldTree<unknown>) {
  form().markAsTouched();
  form().errorSummary()[0]?.fieldTree().focusBoundControl();
}
