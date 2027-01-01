import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideFileX, lucideLayoutTemplate } from '@ng-icons/lucide';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { IssueTemplate } from '@_shared/types';
import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-template-selection',
  imports: [HlmComboboxImports, NgIcon],
  templateUrl: './template-selection.html',
})
export class TemplateSelection {
  readonly templates = input.required<IssueTemplate[]>();
  readonly selected = input.required<IssueTemplate | null>();

  readonly picked = output<IssueTemplate | null>();

  protected readonly controlId = nextControlId('template');
  protected readonly icon = lucideLayoutTemplate;
  protected readonly noneIcon = lucideFileX;
}
