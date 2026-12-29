import { PerspectiveCamera, Vector3 } from 'three';
import type { Arena } from '../../src/content/arena.ts';
import { cfg } from '../../src/content/config.ts';
import { createStepper } from '../../src/core/clock.ts';
import { createDirector, type DirectorSettings } from '../../src/presentation/camera/director.ts';
import { createGlide, wasPut } from '../../src/presentation/match/glide.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchEvent, MatchSetup, MatchState, Vec3 } from '../../src/simulation/types.ts';
import { personIn } from './bots.ts';
import { createClumsy } from './clumsy.ts';

/** One picture of a match, as play.ts draws it. */
export interface Picture { before: MatchState; now: MatchState; share: number; seconds: number; events: readonly MatchEvent[] }

/** Plays a whole match the way play.ts does, with a clumsy child in it, and shows every picture. `next` is how long each one takes. */
export function film(setup: MatchSetup, next: () => number, show: (picture: Picture) => void): MatchState {
  const match = createMatch(setup);
  const { state } = match;
  const her = personIn(setup);
  const child = createClumsy(setup, her, setup.seed + 1);
  const bots = createBots(setup, { people: [her], difficulty: 'medium', seed: setup.seed + 2 });
  const stepper = createStepper(cfg('game.simulation.stepsPerSecond'));
  let before = structuredClone(state);
  let sinceOver = 0;
  while (sinceOver < 1) {
    const seconds = next();
    const { steps, between: share } = stepper.advance(seconds);
    const events: MatchEvent[] = [];
    for (let i = 0; i < steps; i++) {
      before = structuredClone(state);
      events.push(...match.step({ ...bots.commands(state), [her]: child(state) }));
    }
    show({ before, now: state, share, seconds, events });
    if (state.clock?.phase === 'over') sinceOver += seconds;
  }
  return state;
}

/** Where the balls and these players are drawn, worked out again here, so that the camera cannot check itself. */
export function createDrawn() {
  const glides = new Map<string, ReturnType<typeof createGlide>>();
  return {
    balls: ({ before, now, share }: Picture): Vector3[] => now.balls.map(({ position: to }, i) => {
      const from = before.balls[i]?.position ?? to;
      const at = ({ x, y, z }: Vec3) => new Vector3(x, y, z);
      return wasPut(from, to) ? at(to) : at(from).lerp(at(to), share);
    }),
    players({ before, now, share, seconds }: Picture): Map<string, Vector3> {
      return new Map(now.players.map((player, i) => {
        const glide = glides.get(player.id) ?? createGlide();
        glides.set(player.id, glide);
        glide.move((before.players[i] ?? player).position, player.position, share, seconds);
        return [player.id, glide.at.clone()];
      }));
    },
  };
}

/** Somebody watching on a screen of this shape, with a real camera. Their settings and whom they play may change while they do. */
export function createWatcher(arena: Arena, aspect: number, settings: DirectorSettings, people: readonly string[]) {
  const camera = new PerspectiveCamera(50, aspect);
  const chosen = { settings, people };
  const director = createDirector({
    arena, people: () => chosen.people, settings: () => chosen.settings,
    // As setUp() in bots.ts has the teams.
    towards: (id) => (id.startsWith('blue') ? 'right' : 'left'),
  });
  return {
    camera,
    director,
    aspect,
    chosen,
    look({ before, now, share, seconds }: Picture) {
      director.update(camera, before, now, share, seconds);
      camera.updateMatrixWorld();
    },
    /** Where it is in the picture, from -1 to 1 each way. */
    see: (at: Vector3) => at.clone().project(camera),
  };
}
export type Watcher = ReturnType<typeof createWatcher>;
