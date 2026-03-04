import { Component, inject } from '@angular/core';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { AsyncPipe } from '@angular/common';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { NewWorkspaceForm } from '../pages/scrumsheet/components/new-workspace-form/new-workspace-form';
import { WorkspaceRepo } from '../core/services';
import { injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-navigation',
  templateUrl: './navigation.component.html',
  styleUrl: './navigation.component.scss',
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    AsyncPipe,
    RouterLink,
    RouterLinkActive,
  ],
})
export class NavigationComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly dialog = inject(MatDialog);
  private readonly workspaceRepo = inject(WorkspaceRepo);

  workspaceQuery = injectQuery(() => ({
    queryKey: ['my-workspaces'],
    queryFn: () => this.workspaceRepo.getMyWorkspaces()
  }))

  isHandsetOrTablet: Observable<boolean> = this.breakpointObserver.observe([Breakpoints.Handset, Breakpoints.Tablet]).pipe(
    map((result) => result.matches),
    shareReplay(),
  );

  openDialog() {
    const dialogRef = this.dialog.open(NewWorkspaceForm);
  }
}
