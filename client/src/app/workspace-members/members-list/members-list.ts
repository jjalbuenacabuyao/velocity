import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatListModule } from '@angular/material/list';
import { User } from '@core/types';

type MemberListItem = User & {
  fullName: string;
  initials: string;
};

type MemberGroup = {
  letter: string;
  members: MemberListItem[];
};

@Component({
  selector: 'vel-members-list',
  imports: [MatListModule],
  templateUrl: './members-list.html',
  styleUrl: './members-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MembersList {
  readonly members = input<User[]>([]);
  readonly searchQuery = input('');
  protected readonly membersByLetter = computed<MemberGroup[]>(() => {
    const members = this.members();
    const query = this.searchQuery().trim().toLowerCase();

    const grouped = members
      .map((member) => {
        const fullName = `${member.firstName} ${member.lastName}`.trim();
        const initials =
          `${member.firstName?.[0] ?? ''}${member.lastName?.[0] ?? ''}`.toUpperCase() || '?';

        return {
          ...member,
          fullName,
          initials,
        };
      })
      .filter((member) => {
        if (!query) return true;

        return member.fullName.toLowerCase().includes(query) || member.email.toLowerCase().includes(query);
      })
      .slice()
      .sort((a, b) => a.firstName.localeCompare(b.firstName))
      .reduce(
        (acc, member) => {
          const letter = member.firstName?.[0]?.toUpperCase() ?? '#';

          if (!acc[letter]) {
            acc[letter] = { letter, members: [] as MemberListItem[] };
          }

          acc[letter].members.push(member);
          return acc;
        },
        {} as Record<string, MemberGroup>,
      );

    return Object.values(grouped);
  });
}
