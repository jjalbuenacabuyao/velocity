import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { ProfileMenu } from '@_shared/profile-menu/profile-menu';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';
import { MembersList } from './members-list/members-list';
import { MemberSearch } from './member-search/member-search';
import { AddMemberButton } from './add-member-button/add-member-button';
import { Queries } from './_data/queries';
import { map } from 'rxjs';

@Component({
  selector: 'vel-workspace-members',
  imports: [
    MatToolbarModule,
    ProfileMenu,
    NavigationToggle,
    MembersList,
    MemberSearch,
    AddMemberButton,
  ],
  templateUrl: './workspace-members.html',
  styleUrl: './workspace-members.css',
  providers: [Queries],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceMembers {
  private readonly route = inject(ActivatedRoute);
  private readonly queries = inject(Queries);

  private readonly routeWithWorkspaceId = this.route.parent ?? this.route;
  private readonly workspaceId = toSignal(
    this.routeWithWorkspaceId.paramMap.pipe(map((params) => Number(params.get('workspaceId')))),
    {
      initialValue: Number(this.routeWithWorkspaceId.snapshot.paramMap.get('workspaceId')),
    },
  );

  protected readonly workspaceMembers = this.queries.workspaceMembersQuery(this.workspaceId()).data;
  protected readonly memberSearchQuery = signal('');
}
