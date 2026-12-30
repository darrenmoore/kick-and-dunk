import { cfg } from '../../content/config.ts';
import { enrol, type Team, team } from '../../content/lookup.ts';
import { type Club, colorIds, isColorId, myPlayer } from './kept.ts';

/** What a team in teams.json has, for one that somebody made. `star` is their own player. */
export function teamFrom({ name, badge, color }: Club, star: string, mates?: string): Team {
  const id = isColorId(color) ? color : colorIds()[0] ?? 'blue';
  const its = cfg('profiles.teamColors')[id];
  // A colour of one of the usual teams is only named: its shirts are the ones in teams.json.
  const { player, keeper, looksLike, glow, end } = 'player' in its ? { ...its, end: undefined } : team(its.mates);
  return { label: name, badge, star, looksLike, ...(glow ? { glow } : {}), ...(end ? { end } : {}), player, keeper, mates: mates ?? its.mates };
}

const idOf = (person: string) => `club-${person}`;

/** The team that somebody made, as an id for `team()` and for everything else that asks for one. Nothing while they have no player of their own. */
export function teamOfPerson(person?: string): string | undefined {
  const club = myPlayer.clubOf(person);
  const player = myPlayer.playerOf(person);
  return club && enrol(idOf(player.person), teamFrom(club, player.id));
}

const isNear = (one: string, two: string): boolean => {
  const near = (id: string): readonly string[] => (isColorId(id) ? cfg('profiles.teamColors')[id].near : []);
  return one === two || near(one).includes(two) || near(two).includes(one);
};

/** The team of `second` for a match against `first`. As in football, the visitors change their shirts when both look alike, and nobody is on the pitch twice. */
export function teamAgainst(first: string, second: string): string | undefined {
  const [home, away] = [myPlayer.clubOf(first), myPlayer.clubOf(second)];
  if (!home || !away) return undefined;
  const { id, person } = myPlayer.playerOf(second);
  const color = isNear(home.color, away.color) ? colorIds().find((other) => !isNear(home.color, other)) ?? away.color : away.color;
  const theirs = teamFrom(home, '').mates;
  const wanted = teamFrom({ ...away, color }, id);
  const mates = wanted.mates === theirs ? colorIds().map((each) => cfg('profiles.teamColors')[each].mates).find((each) => each !== theirs) : wanted.mates;
  return enrol(`${idOf(person)}-away`, teamFrom({ ...away, color }, id, mates));
}
