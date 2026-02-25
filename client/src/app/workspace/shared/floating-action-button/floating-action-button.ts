import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { NewProjectDialog } from '../new-project-dialog/new-project-dialog';

@Component({
  selector: 'vel-floating-action-button',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  templateUrl: './floating-action-button.html',
  styleUrl: './floating-action-button.scss',
})
export class FloatingActionButton {
  private readonly dialog = inject(MatDialog);

  openNewProjectDialog() {
    const dialogRef = this.dialog.open(NewProjectDialog);
  }
}
