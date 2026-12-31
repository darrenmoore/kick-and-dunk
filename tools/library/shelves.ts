import { Group } from 'three';
import type { Character } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { team, teamIds } from '../../src/content/lookup.ts';
import { kitOf } from '../../src/presentation/characters/look.ts';
import { createAnimator } from '../../src/presentation/animation/animator.ts';
import { type ClipId, clips } from '../../src/presentation/animation/clips.ts';
import { createCharacterModel } from '../../src/presentation/characters/model.ts';
import { createEffectPlayer } from '../../src/presentation/library/effect_player.ts';
import { addGraphic, type BuiltGraphic } from '../../src/presentation/library/graphic.ts';
import { effects, graphics } from '../../src/presentation/library/registry.ts';
import { createBallView } from '../../src/presentation/match/ball.ts';
import type { BallState } from '../../src/simulation/types.ts';
import type { Stand } from '../../src/presentation/stand.ts';
import { isPiece, PIECES } from '../pieces/list.ts';
import { el } from '../shared/dom.ts';

/** The thing on show. */
export interface Exhibit {
  /** From the beginning. */
  play(): void;
  /** Moves it on. `speed` is already in `seconds`; it is for whatever the browser moves by itself. */
  update(seconds: number, speed: number): void;
  /** Straight to this long after the start, to stay there. It is not updated again until it is played again. */
  stopAt(seconds: number): void;
  /** It has finished, so Loop can start it over. Something that never ends by itself never is. */
  readonly done: boolean;
  /** How far off the ground it is, for the camera to follow. */
  readonly lift?: number;
  close(): void;
}

/** One tab. */
export interface Shelf {
  label: string;
  /** Flat things on top of the picture, with nothing on the little pitch. */
  flat?: true;
  /** What there is, by id, with the name to show. */
  items: Readonly<Record<string, string>>;
  /** The one choice that goes with an item: who does it, whose colour, which words. */
  choices(item: string): { title: string; options: Readonly<Record<string, string>> };
  open(item: string, choice: string): Exhibit;
}

const labels = (things: Readonly<Record<string, { label: string }>>) =>
  Object.fromEntries(Object.entries(things).map(([id, { label }]) => [id, label]));

const isClip = (id: string): id is ClipId => Object.hasOwn(clips, id);

export function animationShelf(stand: Stand, players: readonly Character[]): Shelf {
  return {
    label: 'Animations',
    items: labels(clips),
    choices: () => ({ title: 'Who', options: Object.fromEntries(players.map(({ id, name }) => [id, name])) }),
    open(item, choice) {
      const player = players.find(({ id }) => id === choice);
      if (!isClip(item) || !player) throw new Error(`Cannot show "${item}" on "${choice}"`);
      const model = createCharacterModel(player);
      stand.turntable.add(model.root);
      stand.setEdge(kitOf(player).shirt);
      stand.setSize(1);
      let lift = 0;
      let animator = createAnimator(() => {});
      return {
        play() {
          // A new one each time, because playing a looping clip that is already going does nothing.
          animator = createAnimator((pose) => {
            model.setPose(pose);
            lift = Math.max(0, pose.move[1]) * player.body.height;
          });
          animator.play(item);
        },
        update: (seconds) => animator.update(seconds),
        stopAt: (seconds) => animator.update(seconds),
        get done() { return animator.finished; },
        get lift() { return lift; },
        close: () => model.dispose(),
      };
    },
  };
}

function restingBall(): BallState {
  const still = { x: 0, y: 0, z: 0 };
  return {
    id: 0, position: { x: 0, y: cfg('game.ball.radius'), z: 0 }, velocity: still, spin: still,
    held: 'free', holder: null, lastTouch: null, live: true,
  };
}

export function effectShelf(stand: Stand): Shelf {
  return {
    label: 'Effects',
    items: labels(effects),
    choices: () => ({ title: 'Whose colour', options: Object.fromEntries(teamIds().map((id) => [id, team(id).label])) }),
    open(item, choice) {
      const effect = effects[item];
      if (!effect) throw new Error(`Unknown effect "${item}"`);
      const color = team(choice).player.shirt;
      const place = new Group();
      const player = createEffectPlayer(place);
      stand.setEdge(color);
      stand.setSize(effect.closeUp);

      const state = restingBall();
      const ball = effect.shownAt === 'ball' ? createBallView() : undefined;
      ball?.draw(state, state, 1, 0);
      if (ball) place.add(ball.object);

      /** Close up everything happens in the middle. On the real pitch a goal's effect goes just in front of the goal. */
      function spot() {
        if (ball) return state.position;
        const { arena, view } = stand;
        return { x: view === 'game' && arena ? arena.pitch.length / 2 - 1 : 0, y: 0, z: 0 };
      }
      return {
        play() {
          // Dragging turns the close-up, but must not turn the real pitch.
          (stand.view === 'game' ? stand.scene : stand.turntable).add(place);
          player.stop();
          player.play(item, spot(), { color, strength: 1 });
        },
        update: (seconds) => player.update(seconds),
        stopAt: (seconds) => player.update(seconds),
        get done() { return !player.busy; },
        close() {
          player.dispose();
          ball?.dispose();
          place.removeFromParent();
        },
      };
    },
  };
}

/** Every graphic that a match shows at the same time, where it has them. */
const EVERYTHING = 'everything';
/** Between one state of a sample and the next. */
const STEP_SECONDS = 1.1;

export function graphicShelf(layer: HTMLElement): Shelf {
  return {
    label: 'Graphics',
    flat: true,
    items: { [EVERYTHING]: 'All together', ...labels(graphics) },
    choices: (item) => ({
      title: 'Which one',
      options: item === EVERYTHING
        ? { playing: 'A super move' }
        : Object.fromEntries(Object.keys(graphics[item]?.samples ?? {}).map((name) => [name, name])),
    }),
    open(item, choice) {
      const shown = item === EVERYTHING
        ? Object.values(graphics).filter(({ alone }) => !alone).map((graphic) => ({ graphic, states: Object.values(graphic.samples)[0] ?? [] }))
        : [graphics[item]].flatMap((graphic) => (graphic ? [{ graphic, states: graphic.samples[choice] ?? [] }] : []));
      if (!shown.length) throw new Error(`Unknown graphic "${item}"`);
      layer.classList.toggle('whole', item === EVERYTHING);
      const longest = Math.max(...shown.map(({ states }) => states.length));
      const lastStep = (longest - 1) * STEP_SECONDS;
      let built: BuiltGraphic<unknown>[] = [];
      let age = 0;
      let running = 1;
      const animations = () => layer.getAnimations({ subtree: true });

      function show(step: number) {
        shown.forEach(({ states }, i) => {
          if (step < states.length) built[i]?.show(states[step]);
        });
      }
      const stepAt = (seconds: number) => Math.min(longest - 1, Math.floor(seconds / STEP_SECONDS + 1e-9));

      return {
        play() {
          // Built again each time, so that a meter fills up from nothing.
          layer.replaceChildren();
          age = 0;
          built = shown.map(({ graphic }) => addGraphic(layer, graphic));
          show(0);
          // Whatever has just been made goes at full speed until it is told otherwise.
          running = 1;
        },
        // The browser moves everything by itself, on the graphics card. Setting the time of every letter for every
        // picture instead takes it off the card, and is slow enough to stutter.
        update(seconds, speed) {
          const next = stepAt(age + seconds);
          const isNew = next > stepAt(age);
          age += seconds;
          if (isNew) show(next);
          if (speed === running && !(isNew && speed !== 1)) return;
          running = speed;
          for (const animation of animations()) animation.updatePlaybackRate(speed);
        },
        stopAt(seconds) {
          const advance = (by: number) => {
            for (const animation of animations()) {
              animation.pause();
              animation.currentTime = Number(animation.currentTime ?? 0) + by * 1000;
            }
          };
          // One step at a time, or the changes on the way would be missed.
          for (let step = 1; step <= stepAt(seconds); step++) {
            advance(STEP_SECONDS);
            show(step);
          }
          advance(seconds - stepAt(seconds) * STEP_SECONDS);
        },
        get done() {
          // Something that sways for ever is not waited for.
          return age > lastStep && animations().every(({ playState, effect }) =>
            playState === 'finished' || effect?.getComputedTiming().endTime === Infinity);
        },
        close: () => layer.replaceChildren(),
      };
    },
  };
}

/** What the menus are made of. In a page of its own inside this one, because the CSS of the menus would change the tool as well. */
export function menuShelf(layer: HTMLElement): Shelf {
  return {
    label: 'Menus',
    flat: true,
    items: labels(PIECES),
    choices: (item) => ({ title: 'How it is', options: isPiece(item) ? Object.fromEntries(PIECES[item].states.map((state) => [state, state])) : {} }),
    open(item, choice) {
      const page = el('iframe', { title: 'The piece', className: 'menu-piece' });
      const load = () => {
        page.src = `../pieces/#${item}?${encodeURIComponent(choice)}`;
        layer.replaceChildren(page);
      };
      return {
        play: load,
        // It waits for a press, as in the game.
        update() {},
        stopAt() {},
        done: false,
        close: () => layer.replaceChildren(),
      };
    },
  };
}
