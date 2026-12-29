import { el } from '../../../tools/shared/dom.ts';
import type { Arena } from '../../content/arena.ts';
import type { Character } from '../../content/character.ts';
import { savedCharacters } from '../../content/character_files.ts';
import { cfg } from '../../content/config.ts';
import { team } from '../../content/lookup.ts';
import { createRandom } from '../../core/random.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { type CastMember, createShowcase, type ShowcaseSetup, type View } from '../../presentation/showcase.ts';
import { nightStreet } from '../night_street.ts';
import type { Settings } from '../settings.ts';
import type { Outcome } from './outcome.ts';
import type { Place, Stage, Who } from './party.ts';
import type { EndingPlan } from './plan.ts';
import type { createTimeline } from './timeline.ts';

interface EndingSceneOptions {
  outcome: Outcome;
  plan: Pick<EndingPlan, 'party' | 'dance'>;
  /** Somewhere else than the street, and how many of the other side may come there. */
  own?: { arena: Arena; others: number } & Pick<ShowcaseSetup, 'shine' | 'skyFrom'>;
  quality: Quality;
  settings: () => Readonly<Settings>;
  timeline: ReturnType<typeof createTimeline>;
  onSound(id: string): void;
}

/** From `from` to where it belongs, quickly at first and then gently. */
export function cameraAt({ from, seconds = 1, ...view }: View & { from?: Readonly<View['position']>; seconds?: number }, age: number, calm: boolean): View {
  if (!from || calm || age >= seconds) return view;
  const left = (1 - age / seconds) ** 3;
  const { position: { x, y, z } } = view;
  return { ...view, position: { x: x + (from.x - x) * left, y: y + (from.y - y) * left, z: z + (from.z - z) * left } };
}

/** The players after a match, on the street court by night, doing whatever the party that was chosen says. */
export function createEndingScene(container: HTMLElement, { outcome, plan: { party, dance }, own, quality, settings, timeline, onSound }: EndingSceneOptions) {
  const { mine, mates, others } = outcome;
  const scene = el('div', { className: 'scene shown ending-scene' });
  scene.classList.toggle('gloomy', party.gloomy === true);
  container.append(scene);

  const { mates: mostMates, others: mostOthers } = cfg('ending.players')[quality];
  const played = new Set([mine, ...mates, ...others].map(({ id }) => id));
  // Whoever was not in the match runs on for the end of it.
  const bench = savedCharacters().filter(({ id, team: of }) => of === mine.team && !played.has(id));
  const inPlaces = (side: Who['side'], players: readonly Character[], places: readonly Place[], most: number) =>
    places.slice(0, most).flatMap((place, i) => (players[i] ? [{ who: { side, i }, member: { character: players[i], ...place } satisfies CastMember }] : []));
  const cast = [
    ...inPlaces('mine', [mine], [party.places.mine], 1),
    ...inPlaces('mates', [...mates, ...bench], party.places.mates, mostMates),
    ...inPlaces('others', others, party.places.others, own?.others ?? mostOthers),
  ];
  const ids = (side: Who['side']) => cast.filter(({ who }) => who.side === side).map(({ member }) => member.character.id);

  let begun = false;
  let age = 0;
  const showcase = createShowcase(scene, {
    arena: own?.arena ?? nightStreet(party.street?.()),
    quality,
    shine: own?.shine,
    skyFrom: own?.skyFrom,
    cast: cast.map(({ member }) => member),
    camera: party.view(),
    onFrame(seconds) {
      if (begun) age += seconds;
      const { calm } = settings();
      for (const { who, member } of cast) {
        const spot = party.moves?.(who, age, calm);
        if (spot) showcase.place(member.character.id, spot);
      }
      const view = cameraAt(party.view(), age, calm);
      const along = party.follows?.(age, calm);
      const moved = ({ x, y, z }: View['position']) => (along ? { x: x + along.x, y: y + along.y, z: z + along.z } : { x, y, z });
      showcase.look({ ...view, position: moved(view.position), target: moved(view.target) });
    },
  });
  for (const [id, many] of Object.entries(party.needs)) showcase.makeReady(id, many);

  const { effects, calm } = settings();
  const color = team(mine.team).player.shirt;
  const stage: Stage = {
    mine: mine.id, mates: ids('mates'), others: ids('others'), color, effects, calm, badge: team(mine.team).badge, number: mine.number,
    random: createRandom(5),
    in: (after, run) => timeline.in(after, run),
    every(seconds, run) {
      const again = (time: number) => {
        run(time);
        timeline.in(seconds, () => again(time + 1));
      };
      again(0);
    },
    effect: (id, at, look, follows) => showcase.effect(id, at, { color, strength: 1, ...look }, follows),
    play: (clip, who) => showcase.play(clip, who),
    face: (face, who) => showcase.setFace(face, who),
    dance() {
      showcase.play(dance.clip, mine.id);
      showcase.setFace(dance.face, mine.id);
      timeline.in(cfg(`animation.seconds.${dance.clip}`) / dance.beats / 2, () => {
        for (const id of stage.mates) {
          showcase.play(dance.clip, id);
          showcase.setFace(dance.face, id);
        }
      });
      for (const id of stage.others) {
        showcase.play('clap', id);
        showcase.setFace('happy', id);
      }
    },
    cheer() {
      for (const side of ['left', 'right'] as const) showcase.onScore(side);
    },
    brighten: () => scene.classList.add('hope'),
    sound: onSound,
  };

  return {
    ready: showcase.ready,
    begin() {
      begun = true;
      party.begin(stage);
    },
    dispose() {
      showcase.dispose();
      scene.remove();
    },
  };
}
export type EndingScene = ReturnType<typeof createEndingScene>;
