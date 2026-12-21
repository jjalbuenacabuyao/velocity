import { Team } from '@_shared/types';

// Two teams can each have a "Sprint 1", so a name that more than one team uses
// says whose it is.
export function tellApartByTeam<
  Key extends 'name' | 'title',
  Item extends Record<Key, string> & { teamId: string },
>(items: Item[], key: Key, teams: Team[]): Item[] {
  const teamsUsing = new Map<string, Set<string>>();
  for (const item of items) {
    const using = teamsUsing.get(item[key]) ?? new Set<string>();
    teamsUsing.set(item[key], using.add(item.teamId));
  }

  return items.map((item) => {
    const code = teams.find((team) => team.id === item.teamId)?.teamCode;

    return code && teamsUsing.get(item[key])!.size > 1
      ? { ...item, [key]: `${item[key]} (${code})` }
      : item;
  });
}
