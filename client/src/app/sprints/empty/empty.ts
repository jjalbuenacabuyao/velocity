import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { NewSprintDialog } from '../../workspaces/new-sprint-dialog/new-sprint-dialog';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

const NEW_SPRINT_DIALOG_ID = 'new-sprint-dialog';

@Component({
  selector: 'vel-empty',
  imports: [MatIcon, MatButtonModule],
  templateUrl: './empty.html',
  styleUrl: './empty.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Empty {
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);

  protected readonly workspaceId = toSignal(
    this.route.parent!.paramMap.pipe(map((params) => Number(params.get('workspaceId')))),
    {
      initialValue: Number(this.route.parent!.snapshot.paramMap.get('workspaceId')),
    },
  );

  protected toggleNewSprintDialog() {
    const existingDialog = this.dialog.getDialogById(NEW_SPRINT_DIALOG_ID);
    if (existingDialog) {
      existingDialog.close();
      return;
    }

    this.dialog.open(NewSprintDialog, {
      id: NEW_SPRINT_DIALOG_ID,
      maxHeight: '80vh',
      data: { workspaceId: this.workspaceId() },
    });
  }
}
