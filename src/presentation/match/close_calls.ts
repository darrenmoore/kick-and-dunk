import { type Camera, Group, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { Random } from '../../core/random.ts';
import type { CloseCall } from '../../simulation/excitement/moment.ts';
import type { MatchState, Vec3 } from '../../simulation/types.ts';
import type { Arena } from '../../content/arena.ts';
import type { Quality } from '../arena/piece.ts';
import { keepClear } from '../effects/shared/behind_ball.ts';
import type { EffectPlayer } from '../library/effect_player.ts';
import { floatOf } from './move_looks.ts';
import { createSkidMarks } from './skid_marks.ts';
import { createSmallWord } from './small_word.ts';
import { createWind, WIND_WAYS } from './wind.ts';

export interface CloseCallShown {
  call: CloseCall;
  size: 'small' | 'good' | 'great';
  /** Where she is looking for the ball next: only dust there, and nothing bright. */
  plain: boolean;
  /** How exciting the match is, from 0 to 1. More of everything. */
  excitement: number;
  /** Instead of the colour of their team. */
  color?: string;
}

/** What can go off at somebody's feet. The names of effects, and whether they are only dust. A list to add to. */
const AT_HER_FEET = [
  { effect: 'dust-poof', dust: true }, { effect: 'dust-ring', dust: true }, { effect: 'dust-whirl', dust: true }, { effect: 'pop-stars', dust: false },
];
/** Said for one that is great. */
const wordsFor = (moment: string) => {
  const words: Readonly<Record<string, readonly string[]>> = cfg('excitement.words');
  return [...(words[moment] ?? []), ...(words.any ?? [])];
};

/** How many of each effect are made before play. */
export const CLOSE_CALLS_MADE = { 'dust-poof': 2, 'dust-ring': 2, 'dust-whirl': 2, 'pop-stars': 2, 'wind-swoosh': 2, 'star-ring': 1, 'shoe-sparks': 7 };

/** Draws a close call: from a puff of dust to a ring, sparks and a word. Never the same twice running. It only reads the match. */
export function createCloseCallView({ arena, player, camera, home, quality, calm, colourOf, random }: {
  arena: Arena;
  player: EffectPlayer;
  camera: Camera;
  home: Camera;
  quality: Quality;
  calm(): boolean;
  /** Everybody in their own colour, by id. */
  colourOf(state: MatchState, id: string): string;
  random: Random;
}) {
  const skids = createSkidMarks();
  const winds = [createWind(quality === 'low'), createWind(quality === 'low')];
  const word = createSmallWord(arena.pitch);
  /** Whom the word goes along with. */
  let wordOf: string | undefined;
  const object = new Group().add(skids.object, ...winds.map((wind) => wind.object), word.object);
  const lately = new Map<string, unknown>();
  const sparking = new Map<string, { left: number; wait: number; color: string }>();
  const clear: Vector3[] = [];

  /** Any but the last one of its kind. */
  function fresh<T>(kind: string, from: readonly T[]): T | undefined {
    const others = from.filter((each) => each !== lately.get(kind));
    const list = others.length ? others : from;
    const picked = list[Math.floor(random() * list.length)];
    lately.set(kind, picked);
    return picked;
  }

  /** Puts one off, pointing the way somebody goes. */
  function play(effect: string, at: Vec3, way: { x: number; z: number }, color: string, strength: number) {
    player.play(effect, at, { color, strength }).object.rotation.y = Math.atan2(-way.z, way.x);
  }

  return {
    object,
    show({ call: { moment, player: who, at, way, good, of }, size, plain, excitement, color: own }: CloseCallShown, state: MatchState) {
      const color = own ?? colourOf(state, who);
      const quiet = calm();
      const dull = plain || quiet;
      const strength = Math.min(1, 0.25 + 0.45 * good + 0.35 * excitement);
      const runner = of === 'runner' ? state.players.find(({ id }) => id === who) : undefined;
      const here = runner?.position ?? at;
      // Where it happened, a moment ago, but never so far behind her that it seems to have nothing to do with her.
      const gone = Math.hypot(here.x - at.x, here.z - at.z);
      const share = Math.min(1, cfg('excitement.behind') / Math.max(0.01, gone));
      const behind = { x: here.x + (at.x - here.x) * share - way.x * 0.3, y: 0, z: here.z + (at.z - here.z) * share - way.z * 0.3 };
      const feet = fresh('feet', AT_HER_FEET.filter(({ dust }) => dust || !dull));
      if (feet) play(feet.effect, behind, way, color, quiet ? 0 : strength);
      if (size === 'small') return;

      if (of === 'runner') skids.start(who, color, dull);
      if (!quiet) {
        const ways = of === 'runner' ? [...WIND_WAYS, 'swoosh' as const] : ['swoosh' as const];
        const wind = fresh('wind', plain ? ways.filter((each) => each !== 'swoosh') : ways);
        if (wind === 'swoosh') play('wind-swoosh', behind, way, color, strength);
        else if (wind) {
          // Now and then in every colour there is.
          const party = size === 'great' && fresh('rainbow', [true, false]);
          (winds.find(({ free }) => free) ?? winds[0])?.start(who, wind, party ? cfg('effects.partyColors') : [color, '#ffffff', color, color]);
        }
      }
      if (size === 'good') return;

      if (!dull) {
        // The dust stays where it happened, and this is under her now.
        play('star-ring', { x: here.x, y: 0, z: here.z }, way, color, strength);
        if (of === 'runner' && quality !== 'low') sparking.set(who, { left: cfg('excitement.sparkSeconds'), wait: 0, color });
      }
      const said = fresh('word', wordsFor(moment));
      wordOf = runner?.id;
      const speed = runner ? Math.hypot(runner.velocity.x, runner.velocity.z) : 0;
      // The way she goes by now, because it was worked out a moment ago.
      const going = runner && speed > 1 ? { x: runner.velocity.x / speed, z: runner.velocity.z / speed } : way;
      if (said) word.say(said, here, going, color, (random() - 0.5) * 0.24);
    },
    /** Only the marks from somebody's shoes. */
    skid(who: string, color: string): void {
      skids.start(who, color, calm());
    },
    /** `seconds` of real time, 0 while paused. After the camera has been put in its place. */
    draw(before: MatchState, now: MatchState, share: number, seconds: number) {
      const mix = (from: Vec3, to: Vec3): Vec3 => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share });
      const find = (who: string) => {
        const i = now.players.findIndex(({ id }) => id === who);
        const [was, is] = [before.players[i], now.players[i]];
        if (!was || !is) return undefined;
        const speed = Math.hypot(is.velocity.x, is.velocity.z);
        const way = speed > 0.5 ? { x: is.velocity.x / speed, z: is.velocity.z / speed } : { x: Math.sin(is.facing), z: Math.cos(is.facing) };
        return { at: mix(was.position, is.position), way };
      };
      now.balls.forEach((ball, i) => {
        const at = mix((before.balls[i] ?? ball).position, ball.position);
        // Where it is drawn, which is not quite where it is while a super move makes it float.
        (clear[i] ??= new Vector3()).set(at.x, at.y + floatOf(before, now, ball, share), at.z);
      });
      clear.length = now.balls.length;
      keepClear(clear, cfg('game.ball.radius'));

      skids.draw((who) => find(who)?.at, seconds);
      for (const wind of winds) wind.draw(find, camera, seconds);
      word.draw(clear, camera, home, seconds, wordOf === undefined ? undefined : find(wordOf)?.at);
      for (const [who, spark] of sparking) {
        const found = find(who);
        spark.left -= seconds;
        spark.wait -= seconds;
        if (!found || spark.left <= 0) sparking.delete(who);
        else if (spark.wait <= 0 && found.at.y < 0.05) {
          play('shoe-sparks', { ...found.at, y: 0.06 }, found.way, spark.color, 0.8);
          spark.wait = cfg('excitement.sparkEverySeconds');
        }
      }
    },
    dispose() {
      keepClear([], 0);
      word.dispose();
    },
  };
}
