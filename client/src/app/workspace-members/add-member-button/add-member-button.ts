import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute } from '@angular/router';
import { User } from '@core/types';
import { AddMemberDialog } from '../add-member-dialog/add-member-dialog';

@Component({
  selector: 'vel-add-member-button',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './add-member-button.html',
  styleUrl: './add-member-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddMemberButton {
  readonly workspaceMembers = input<User[]>([]);

  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly routeWithWorkspaceId = this.route.parent ?? this.route;

  openDialog() {
    const workspaceId = Number(this.routeWithWorkspaceId.snapshot.paramMap.get('workspaceId'));
    if (!workspaceId) return;

    this.dialog.open(AddMemberDialog, {
      data: {
        workspaceId,
        workspaceMembers: this.workspaceMembers(),
      },
    });
  }
}
