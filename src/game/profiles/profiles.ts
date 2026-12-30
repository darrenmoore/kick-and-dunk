import type { Player } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { savedCharacters } from '../../content/character_files.ts';
import { progress } from '../campaign/progress.ts';
import { badgeIds, type Club, colorIds, type MyLook, type MyPlayer, myPlayer, usualTeamName } from '../my_player/kept.ts';
import { teamFrom } from '../my_player/team.ts';
import { isForSomebody, startCopying } from './copy.ts';
import { nextId } from './person.ts';
import { idsIn } from './stores.ts';
import { FIRST, type Who, who } from './who.ts';

/** Somebody who plays on this computer. */
export interface Profile extends MyLook {
  id: string;
  club: Club;
  /** Of their team, and behind their face. */
  color: string;
}

/**
 * Everybody who plays on this computer: whoever has a player of their own, and has not been taken away. `kept` says which ids there are in the browser
 * just now, because another tab can have added somebody.
 */
export function createProfiles(looks: MyPlayer, playing: Who, kept: () => ReturnType<typeof idsIn> = () => ({ all: [], players: [] })) {
  const withTeam = (id: string, look: MyLook): Profile => {
    const club = looks.clubOf(id) ?? { name: look.name, badge: '', color: '' };
    return { id, club, color: teamFrom(club, id).player.shirt, ...look };
  };
  const all = (): Profile[] => looks.ids().flatMap((id) => {
    const look = looks.of(id);
    return look && !playing.isGone(id) ? [withTeam(id, look)] : [];
  });
  const isFree = (name: string) => !all().some((each) => each.name.toLowerCase() === name.toLowerCase());
  return {
    all,
    now: (): Profile | undefined => all().find(({ id }) => id === playing.now()),
    /** The last two who played, the first of them first, as far as they are still there. */
    last: (): Profile[] => playing.last().flatMap((id) => all().find((each) => each.id === id) ?? []),
    play: playing.play,
    mayAdd: (): boolean => all().length < cfg('profiles.most'),
    /** Somebody new. The very first has whatever was done before there were profiles. An id is never used again, or they would get another one's things. */
    add(look: MyLook, club?: Club): Profile {
      const { all: ever, players } = kept();
      const taken = [...looks.ids(), ...players];
      const id = taken.length || playing.isGone(FIRST) ? nextId([...taken, ...ever]) : FIRST;
      looks.keepFor(id, look);
      if (club) looks.keepClub(id, club);
      return withTeam(id, look);
    },
    takeAway: playing.takeAway,
    keepTeam: looks.keepClub,
    /** A team for somebody new, in a colour and with a badge that nobody has yet. */
    newTeam(player: string): Club {
      const others = all().map(({ club }) => club);
      const [colors, badges] = [colorIds(), badgeIds()];
      return {
        name: usualTeamName(player),
        color: colors.find((id) => others.every(({ color }) => color !== id)) ?? colors[0] ?? '',
        badge: badges.find((id) => others.every(({ badge }) => badge !== id)) ?? badges[0] ?? '',
      };
    },
    /** Whom somebody new can look like, those first that nobody is called yet. */
    looks(): Player[] {
      const saved = savedCharacters();
      const some = cfg('profiles.looks').flatMap((id) => saved.find((each) => each.id === id) ?? []);
      return [...some.filter(({ name }) => isFree(name)), ...some.filter(({ name }) => !isFree(name))];
    },
  };
}
export type Profiles = ReturnType<typeof createProfiles>;

function keptIds(): ReturnType<typeof idsIn> {
  try {
    return idsIn(localStorage);
  } catch {
    // Without a store there is only what is remembered.
    return { all: [], players: [] };
  }
}

// Everything that uses the profiles waits for this, so nobody's things are read before the server's copy of them is here.
if (isForSomebody()) {
  await startCopying();
  // Read now, because copy.ts takes it that the game remembers what was there at this moment.
  who.last();
  myPlayer.ids();
  progress.now();
}

export const profiles = createProfiles(myPlayer, who, keptIds);
