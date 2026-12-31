import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { move } from '../../content/lookup.ts';
import { createRandom } from '../../core/random.ts';
import type { Audio } from '../../presentation/audio/audio.ts';
import type { Show } from '../../presentation/match/show.ts';
import { createLevel } from '../../simulation/excitement/level.ts';
import type { CloseCall } from '../../simulation/excitement/moment.ts';
import { createWatcher } from '../../simulation/excitement/watcher.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import type { MatchEvent, MatchSetup, MatchState } from '../../simulation/types.ts';
import { createChooser, type Shown } from './choose.ts';

/** The crowd's sounds that go on all through a match, and get louder and softer. */
const CROWD = ['crowd-murmur', 'crowd-claps', 'crowd-rumble', 'crowd-come-on'] as const;

const smooth = (value: number, from: number, to: number) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

export interface ThrillsOptions {
  setup: Pick<MatchSetup, 'arena' | 'attacks' | 'players'>;
  /** The crowd is on its side, or on both. */
  myTeam: string | readonly string[];
  /** Whom persons play, by id. */
  people: readonly string[];
  /** Left out when there is no sound. */
  audio?: Pick<Audio, 'play' | 'stop' | 'setHype' | 'setLoudness'>;
  /** Asked for each time, because another is made when the quality changes. */
  show(): Pick<Show, 'closeCall' | 'bigKick' | 'setExcitement'>;
  ground: { setExcitement(how: number): void };
  /** For what is shown and what is not. Never the match's own luck. */
  luck: number;
}

/** Where somebody scores is where they look for the ball: nothing bright this near to it. */
function isPlain({ arena, attacks }: { arena: Arena; attacks: MatchSetup['attacks'] }, team: string | undefined, at: { x: number; z: number }): boolean {
  return (attacks[team ?? ''] ?? []).some((side) =>
    Math.hypot(at.x - ((side === 'left' ? -1 : 1) * arena.pitch.length) / 2, at.z) < cfg('excitement.show.plainNearGoal'));
}

/**
 * Makes running round somebody look and sound as good as it feels, and the whole place follow how exciting the match is. It is
 * told of every step afterwards and gives nothing back, so a match comes out the same without it.
 */
export function createThrills({ setup, myTeam, people, audio, show, ground, luck }: ThrillsOptions) {
  const isOurs = (id: string | undefined) => id !== undefined && [myTeam].flat().includes(id);
  const watcher = createWatcher();
  const level = createLevel({ ...setup, myTeam, people });
  const teamOf = (id: string) => setup.players.find((each) => each.id === id)?.team;
  const plainAt = (call: CloseCall) => isPlain(setup, teamOf(call.player), call.at);
  const chooser = createChooser({ people, random: createRandom(luck), isPlain: plainAt });
  /** As it is seen and heard: it follows the real one a little later, so that nothing jumps. */
  let felt = 0;
  /** The same for how much the match is dragging. */
  let dragging = 0;
  let dragged = 0;
  let quiet = 0;
  let hyped = -1;
  /** Somebody winds up a super, and the whole place waits for it. */
  let isWaiting = false;
  for (const id of CROWD) audio?.setLoudness(id, 0);
  for (const id of CROWD) audio?.play(id);

  /** Two people in the same shirts would have the same colour, so all but the first get one of their own. */
  function colorFor(state: MatchState, id: string): string | undefined {
    const team = state.players.find((each) => each.id === id)?.team;
    const mates = people.filter((each) => state.players.find((player) => player.id === each)?.team === team);
    const place = mates.indexOf(id);
    return place > 0 ? cfg('excitement.moreColors')[(place - 1) % cfg('excitement.moreColors').length] : undefined;
  }

  function hear({ call: { moment, good, player, row }, size }: Shown) {
    if (!audio) return;
    const sounds: Readonly<Record<string, string>> = cfg('excitement.sounds');
    if (size === 'great') audio.play('close-call-great');
    else audio.play(sounds[moment] ?? 'close-call', { strength: people.includes(player) ? 0.35 + 0.65 * good : 0, step: row - 1 });
    // "Ooh, OOH, OOOOH!"
    if (!people.includes(player)) return;
    if (size === 'great') audio.play('crowd-wow-big');
    else audio.play('crowd-wow', { strength: size === 'small' ? 0 : 0.5 + 0.15 * row + 0.2 * felt });
  }

  const isSuper = (id: string) => momentCalled(move(id).moment)?.super === true;

  /** The moves of her team: a combo is cheered louder the longer it is, a full bar louder still, and a super most of all. */
  function cheer(state: MatchState, events: readonly MatchEvent[]) {
    const { combo, comboMost, hypeFull, super: whenSuper } = cfg('excitement.level.up');
    const { oohFrom, wildFrom } = cfg('hud.crowd');
    for (const event of events) {
      if (event.type === 'trick' && isOurs(event.team)) {
        level.raise(combo * Math.min(event.count, comboMost));
        if (event.count >= wildFrom) audio?.play('crowd-wow-big');
        else if (event.count >= oohFrom) audio?.play('crowd-wow', { strength: event.count / wildFrom });
      } else if (event.type === 'hype-full' && isOurs(event.team)) {
        level.raise(hypeFull);
        audio?.play('crowd-cheer');
      } else if (event.type === 'move' && isSuper(event.move)) {
        if (event.stage === 'start') audio?.play('crowd-gasp');
        else if (isOurs(teamOf(event.player))) level.raise(whenSuper);
      }
    }
    isWaiting = state.players.some(({ move: doing }) => doing !== null && doing.through < 1 && isSuper(doing.id));
  }

  /** Somebody else's shot must never wait for her trick. */
  const mayWait = (now: MatchState, { player }: CloseCall) => now.players.every(({ id, charge }) => id === player || charge === 0);

  return {
    /** How exciting it is, from 0 to 1. */
    get now() { return level.now; },
    get hush() { return level.hush; },
    /** For a trick or a combo that has worked. */
    raise: level.raise,
    /** After every step of the match. `before` is a copy that nobody changes any more. */
    step(before: MatchState, now: MatchState, events: readonly MatchEvent[]): void {
      const wasHush = level.hush;
      const calls = watcher.step(before, now, events);
      level.step(now, events, calls);
      cheer(now, events);
      dragging = now.dragging;
      for (const shown of chooser.choose(now.tick, calls)) {
        const { call, size } = shown;
        show().closeCall({ call, size, plain: plainAt(call), excitement: felt, color: colorFor(now, call.player) }, now, mayWait(now, call));
        hear(shown);
      }
      if (!wasHush && level.hush) audio?.play('crowd-gasp');
      // It has to end in something, or it would only sound as if the crowd had broken.
      if (level.letOut === 'nothing') audio?.play('crowd-ohh');
      const [kick] = level.letOut === 'kick' ? events.flatMap((event) => (event.type === 'kick' && people.includes(event.player) ? [event] : [])) : [];
      if (!kick) return;
      // Everybody let go of their breath at once.
      level.raise(cfg('excitement.hush.after'));
      audio?.play('big-shot', { strength: kick.strength });
      show().bigKick(kick, now, isPlain(setup, teamOf(kick.player), kick.at));
    },
    /** Once a picture. `seconds` of real time, 0 while paused. */
    update(seconds: number): void {
      // Pausing muffles the music by itself, so it has to be told again afterwards.
      if (seconds === 0) return void (hyped = -1);
      const { followSeconds, crowd, music, musicWhenDragging } = cfg('excitement.feel');
      const { inSeconds, outSeconds, crowdLeft, musicLeft } = cfg('excitement.hush');
      felt += (level.now - felt) * Math.min(1, seconds / followSeconds);
      dragged += (dragging - dragged) * Math.min(1, seconds / followSeconds);
      quiet = Math.min(1, Math.max(0, quiet + (level.hush || isWaiting ? seconds / inSeconds : -seconds / outSeconds)));

      const open = 1 - quiet * (1 - crowdLeft);
      show().setExcitement(felt);
      ground.setExcitement(felt * (1 - quiet));
      if (!audio) return;
      const { murmur, claps, rumble, comeOn } = crowd;
      const asks = smooth(dragged, comeOn.from, comeOn.full);
      const loud = {
        'crowd-murmur': murmur.calm + (murmur.wild - murmur.calm) * felt,
        'crowd-claps': claps.loud * smooth(felt, claps.from, claps.full),
        'crowd-rumble': rumble.loud * smooth(felt, rumble.from, rumble.full),
        'crowd-come-on': comeOn.loud * asks,
      };
      for (const id of CROWD) audio.setLoudness(id, loud[id] * open);
      const hype = (music + (1 - music) * Math.max(felt, musicWhenDragging * asks)) * (1 - quiet * (1 - musicLeft));
      if (Math.abs(hype - hyped) > 0.01) audio.setHype(hyped = hype);
    },
    stop(): void {
      for (const id of CROWD) audio?.stop(id);
    },
  };
}
export type Thrills = ReturnType<typeof createThrills>;
