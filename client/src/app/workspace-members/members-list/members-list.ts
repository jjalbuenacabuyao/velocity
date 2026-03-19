import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatListModule } from '@angular/material/list';
import { User } from '@core/types';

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
  protected readonly membersByLetter = computed(() => {
    const members = this.members();
    const query = this.searchQuery().trim().toLowerCase();

    const grouped = members
      .filter((member) => {
        if (!query) return true;

        const fullName = `${member.firstName} ${member.lastName}`.toLowerCase();
        return fullName.includes(query) || member.email.toLowerCase().includes(query);
      })
      .slice()
      .sort((a, b) => a.firstName.localeCompare(b.firstName))
      .reduce(
        (acc, member) => {
          const letter = member.firstName?.[0]?.toUpperCase() ?? '#';

          if (!acc[letter]) {
            acc[letter] = { letter, members: [] as User[] };
          }

          acc[letter].members.push(member);
          return acc;
        },
        {} as Record<string, { letter: string; members: User[] }>,
      );

    return Object.values(grouped);
  });
}
