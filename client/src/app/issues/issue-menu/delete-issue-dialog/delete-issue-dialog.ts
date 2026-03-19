import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'vel-delete-issue-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './delete-issue-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteIssueDialog {
  protected readonly data = inject<{ issueTitle?: string }>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<DeleteIssueDialog, boolean>);

  protected confirm() {
    this.dialogRef.close(true);
  }
}
