import { Component, input, model } from '@angular/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { Team } from '@_shared/types';
import { WorkspaceSearch } from './workspace-search/workspace-search';

@Component({
  selector: 'vel-search-dialog',
  imports: [HlmDialogImports, WorkspaceSearch],
  templateUrl: './search-dialog.html',
})
export class SearchDialog {
  readonly workspaceId = input.required<string>();
  readonly teams = input<Team[]>();
  readonly open = model(false);
}
