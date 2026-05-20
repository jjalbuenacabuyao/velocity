import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { NewProjectDialog } from '../new-project-dialog/new-project-dialog';
import { NewTeamDialog } from '../new-team-dialog/new-team-dialog';
import { ActivatedRoute } from '@angular/router';
import { IssueFormDialog } from '@_shared/issue-form-dialog/issue-form-dialog';
import { NewSprintDialog } from '../new-sprint-dialog/new-sprint-dialog';

const NEW_SPRINT_DIALOG_ID = 'new-sprint-dialog';

@Component({
  selector: 'vel-floating-action-button',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  templateUrl: './floating-action-button.html',
  styleUrl: './floating-action-button.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloatingActionButton {
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private issueFormDialogRef: MatDialogRef<IssueFormDialog> | null = null;

  openNewProjectDialog() {
    const workspaceId = Number(this.route.snapshot.paramMap.get('id'));

    this.dialog.open(NewProjectDialog, {
      data: { workspaceId },
    });
  }

  openNewTeamDialog() {
    const workspaceId = Number(this.route.snapshot.paramMap.get('id'));

    this.dialog.open(NewTeamDialog, {
      data: { workspaceId },
    });
  }

  openNewSprintDialog() {
    const existingDialog = this.dialog.getDialogById(NEW_SPRINT_DIALOG_ID);
    if (existingDialog) {
      existingDialog.close();
      return;
    }

    const workspaceId = Number(this.route.snapshot.paramMap.get('id'));

    this.dialog.open(NewSprintDialog, {
      id: NEW_SPRINT_DIALOG_ID,
      maxHeight: '80vh',
      data: { workspaceId },
    });
  }

  toggleIssueFormDialog() {
    if (this.issueFormDialogRef) {
      this.issueFormDialogRef.close();
      return;
    }

    this.issueFormDialogRef = this.dialog.open(IssueFormDialog, {
      width: '48rem',
      maxWidth: '96vw',
      maxHeight: '80vh',
    });

    this.issueFormDialogRef.afterClosed().subscribe(() => {
      this.issueFormDialogRef = null;
    });
  }
}
