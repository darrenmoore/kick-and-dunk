import { el } from '../../../tools/shared/dom.ts';
import type { Arena } from '../../content/arena.ts';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { tour } from '../../content/country_files.ts';
import { team } from '../../content/lookup.ts';
import type { ClipId } from '../../presentation/animation/clips.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import type { FaceId } from '../../presentation/characters/faces.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { type CastMember, createShowcase } from '../../presentation/showcase.ts';
import { clipCalled } from '../campaign/hello.ts';
import { type Dance, dances } from '../ending/dances.ts';
import { cameraAt } from '../ending/scene.ts';
import type { Plan } from '../setup.ts';
import { playersOf } from './choice.ts';
import { homeOf } from './plan.ts';
import { colorOf, skyOf } from './pictures.ts';

type Side = 'mine' | 'others';

/** How somebody in front stands who is not a captain of the tour, in the order of their team. The two never do the same. */
const STANDS: Readonly<Record<Side, readonly ClipId[]>> = { mine: ['footOnBall', 'bounce', 'juggle', 'armsFolded'], others: ['crouch', 'armsFolded', 'bounce', 'stretch'] };
const MATES: readonly ClipId[] = ['ready', 'armsFolded', 'stretch', 'crouch'];
/** The other team looks as it plays: from friendly to grim. */
const MOODS: readonly FaceId[] = ['happy', 'cheeky', 'determined'];

/** What somebody does when they are picked, and then goes on doing. A captain does what they do in their own country. */
function habitsOf({ id, team: of }: Character, side: Side): { stands: ClipId; dance: Pick<Dance, 'clip' | 'face'> } {
  const all: readonly Dance[] = Object.values(dances);
  const i = Math.max(0, playersOf(of).findIndex((each) => each.id === id));
  const country = homeOf(of);
  const own = country?.captain === id ? country.shows : undefined;
  const dance = Object.entries(dances).find(([name]) => name === own?.dance)?.[1] ?? all[i % all.length] ?? dances.robot;
  return { stands: own ? clipCalled(own.hello) : STANDS[side][i % STANDS[side].length] ?? 'ready', dance };
}

/** Wet in the light of lamps, as the country it belongs to says or else whenever there are stars. In the sun it would be white with light. */
const wetness = (arena: Arena): number => tour().find((each) => each.arena === arena.id)?.shine ?? (skyOf(arena).stars === true ? cfg('arcade.wetAtNight') : 0);

/** Who of one team is seen: whoever is in front, and as many of the rest as there are places. The keeper comes last. */
function inPlaces(side: Side, { cast, mine, people, teams: [hers] }: Plan, quality: Quality): CastMember[] {
  const own = cast.filter(({ team: of }) => (of === hers) === (side === 'mine'));
  const front = side === 'mine' ? mine : own.find(({ id }) => people.includes(id))?.id ?? (own[0] && team(own[0].team).star);
  const rank = ({ id, role }: Character) => (id === front ? 0 : people.includes(id) ? 1 : role === 'keeper' ? 3 : 2);
  const across = side === 'mine' ? 1 : -1;
  // A second person on her side takes the second place, beside her, and one on the other side is the first of the others.
  return [...own].sort((one, two) => rank(one) - rank(two)).slice(0, cfg('arcade.most')[quality]).flatMap((character, i) => {
    const place = cfg('arcade.places')[i];
    return place ? [{
      character, at: { x: place.x * across, z: place.z }, turn: place.turn * across,
      clip: i ? MATES[(i + (side === 'mine' ? 0 : 1)) % MATES.length] ?? 'ready' : habitsOf(character, side).stands,
    }] : [];
  });
}

interface Wanted { member: CastMember; side: Side; isFront: boolean; from: number }
interface Here { since: number; hasLanded: boolean; until: number }

/**
 * The two teams facing each other in the arena of the match. Whoever is new drops in from above, one at a time, and the arena changes behind
 * them once all of it is there, so nothing ever stands still while she looks for something else.
 */
export function createArcadeScene(stage: HTMLElement, { quality, plan, mood, onLand, onArena }: {
  quality: Quality; plan: Plan;
  /** 0 for the friendliest. */
  mood: number;
  /** Somebody's feet have reached the ground, and whether it is one of the two in front. */
  onLand(isFront: boolean): void;
  /** Another arena is there now. */
  onArena(): void;
}) {
  const container = el('div', { className: 'scene shown arcade-scene' });
  stage.append(container);
  let age = 0;
  let begun = false;
  let face = MOODS[mood] ?? 'determined';
  const wanted = new Map<string, Wanted>();
  const here = new Map<string, Here>();

  function want(next: Plan) {
    const { apartSeconds } = cfg('arcade.drop');
    const all = (['mine', 'others'] as const).flatMap((side) => inPlaces(side, next, quality).map((member, i) => ({ member, side, isFront: !i })));
    const ids = new Set(all.map(({ member }) => member.character.id));
    for (const id of wanted.keys()) if (!ids.has(id)) wanted.delete(id);
    let waiting = 0;
    for (const { member, side, isFront } of all) {
      const { id } = member.character;
      const was = wanted.get(id);
      const isHere = here.has(id);
      // Somebody whose place has changed comes down again there.
      const isSame = was?.member.at.x === member.at.x && was.member.at.z === member.at.z;
      if (isHere && !isSame) here.delete(id);
      wanted.set(id, { member: { ...member, face: side === 'others' ? face : 'happy' }, side, isFront, from: isHere && isSame ? age : age + apartSeconds * waiting++ });
    }
  }
  want(plan);
  // The two in front are there from the start. Everybody else drops in once she is looking.
  const cast = [...wanted.values()].filter(({ isFront }) => isFront);
  for (const { member } of cast) here.set(member.character.id, { since: -10, hasLanded: true, until: 0 });

  function showOff({ side, member: { character } }: Wanted) {
    const { dance } = habitsOf(character, side);
    showcase.play(dance.clip, character.id);
    showcase.setFace(dance.face, character.id);
  }
  function calmDown({ member: { character, clip, face: usual = 'happy' } }: Wanted) {
    showcase.play(clip, character.id);
    showcase.setFace(usual, character.id);
  }

  function move(seconds: number) {
    if (begun) age += seconds;
    showcase.look(cameraAt(cfg('arcade.camera'), begun ? age : 0, isCalm()));
    if (!begun) return;
    for (const id of here.keys()) {
      if (wanted.has(id)) continue;
      showcase.leave(id);
      here.delete(id);
    }
    const { height, seconds: falls } = cfg('arcade.drop');
    for (const [id, one] of wanted) {
      const { member: { at, character }, isFront } = one;
      let its = here.get(id);
      if (!its) {
        if (age < one.from) continue;
        its = { since: age, hasLanded: false, until: Infinity };
        here.set(id, its);
        showcase.arrive({ ...one.member, clip: isCalm() ? one.member.clip : 'cheer', face: 'laughing' });
      }
      if (!its.hasLanded) {
        const share = isCalm() ? 1 : Math.min(1, (age - its.since) / falls);
        showcase.place(id, { y: height * (1 - share ** 2) });
        if (share < 1) continue;
        its.hasLanded = true;
        its.until = age + cfg('arcade.showsOffSeconds') * (isFront ? 1 : 0.35);
        const spot = { x: at.x, y: 0, z: at.z };
        if (!isCalm()) {
          showcase.effect('dust-ring', spot, { color: '#ffffff', strength: 0 });
          if (isFront) showcase.effect('floor-rings', spot, { color: colorOf(character.team), strength: 0 });
        }
        if (isFront) showOff(one);
        onLand(isFront);
      } else if (age > its.until) {
        its.until = Infinity;
        calmDown(one);
      }
    }
  }

  const showcase = createShowcase(container, {
    arena: plan.arena, quality, shine: wetness(plan.arena), skyFrom: cfg('tour.skyFrom'), cast: cast.map(({ member }) => member),
    camera: cfg('arcade.camera'), onFrame: move,
  });
  showcase.makeReady('floor-rings', 2);
  showcase.makeReady('dust-ring', cfg('arcade.most')[quality] * 2);

  let arenaNow = JSON.stringify(plan.arena);
  let placeNow = plan.arena.id;
  const front = (side: Side) => [...wanted.values()].find((each) => each.isFront && each.side === side);

  return {
    ready: showcase.ready,
    begin() {
      begun = true;
      for (const one of [front('mine'), front('others')]) {
        if (!one) continue;
        showOff(one);
        const its = here.get(one.member.character.id);
        if (its) its.until = cfg('arcade.showsOffSeconds');
      }
    },
    /** Another match: whoever is new comes on, and it goes to its arena. Its arena is not seen before `from`. */
    show(next: Plan, from?: Promise<unknown>) {
      want(next);
      const arena = JSON.stringify(next.arena);
      if (arena === arenaNow) return;
      arenaNow = arena;
      const isElsewhere = next.arena.id !== placeNow;
      placeNow = next.arena.id;
      void showcase.goTo(next.arena, { shine: wetness(next.arena), from }).then((came) => {
        if (came && isElsewhere) onArena();
      }, (error: unknown) => console.warn(`${next.arena.name} would not come:`, error));
    },
    /** How hard it is shows in their faces. */
    setMood(next: number) {
      face = MOODS[next] ?? 'determined';
      const [friendliest] = MOODS;
      for (const [id, one] of wanted) {
        if (one.side !== 'others') continue;
        one.member = { ...one.member, face };
        const its = here.get(id);
        if (!its?.hasLanded) continue;
        showcase.setFace(face, id);
        if (!one.isFront) continue;
        showcase.play(face === friendliest ? 'waveHello' : 'armsFolded', id);
        its.until = age + cfg('arcade.showsOffSeconds');
      }
    },
    /** Everybody jumps, and both nets. */
    cheer() {
      showcase.play('cheer');
      showcase.setFace('laughing');
      for (const its of here.values()) if (its.hasLanded) its.until = age + cfg('arcade.showsOffSeconds') * 0.7;
      for (const side of ['left', 'right'] as const) showcase.onScore(side);
    },
    dispose() {
      showcase.dispose();
      container.remove();
    },
  };
}
export type ArcadeScene = ReturnType<typeof createArcadeScene>;
