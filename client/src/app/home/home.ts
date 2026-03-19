import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorkspaceRepo } from '@core/services';
import { Navigation } from '@_shared/navigation/navigation';
import { NewWorkspaceForm } from '../scrumsheet/new-workspace-form/new-workspace-form';

@Component({
  selector: 'vel-home',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatToolbarModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Navigation,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grow min-h-0',
  },
})
export class Home {
  private readonly dialog = inject(MatDialog);
  private readonly workspaceRepo = inject(WorkspaceRepo);

  protected readonly workspaceQuery = injectQuery(() => ({
    queryKey: ['my-workspaces'],
    queryFn: () => this.workspaceRepo.getMyWorkspaces(),
  }));

  protected openDialog() {
    this.dialog.open(NewWorkspaceForm);
  }
}
