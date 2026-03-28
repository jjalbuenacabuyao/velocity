import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { ActivatedRoute } from '@angular/router';
import { Mutations } from '../_data/mutations';
import { DeleteIssueDialog } from './delete-issue-dialog/delete-issue-dialog';

@Component({
  selector: 'vel-issue-menu',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, MatMenuModule],
  templateUrl: './issue-menu.html',
  styleUrl: './issue-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueMenu {
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly mutations = inject(Mutations);

  readonly issueId = input.required<number>();
  readonly issueTitle = input('');

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  protected readonly deleteMutation = this.mutations.deleteMutation(this.issueId);

  protected confirmDelete() {
    const dialogRef = this.dialog.open(DeleteIssueDialog, {
      data: {
        issueTitle: this.issueTitle(),
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean | undefined) => {
      if (!confirmed) return;

      this.deleteMutation.mutate({
        projectId: this.projectId,
      });
    });
  }
}
