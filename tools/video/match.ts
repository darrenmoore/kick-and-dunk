// Plays a match that one of the searches wrote down, in the real game. ?moment=duel-130&<the address of that match>
import { PerspectiveCamera, Vector3 } from 'three';
import { createInput } from '../../src/game/input/input.ts';
import { startGame } from '../../src/game/play.ts';
import { planGame } from '../../src/game/setup.ts';
import type { Command, MatchState } from '../../src/simulation/types.ts';

/** A slow move of the camera round what it looks at. How many times as far away, how much higher, and degrees to the side: from the first to the last. */
interface Glide { seconds: number; far: [number, number]; high?: [number, number]; turn?: [number, number] }
declare global { interface Window { film: { tick(): number; ready: boolean; to?: number; different(): string; glide(how: Glide): void } } }
const address = new URLSearchParams(location.search);
const { presses, log } = await (await fetch(`/moments/${address.get('moment')}.json`)).json() as { presses: [number, Command][] | Record<string, [number, Command][]>; log: { tick: number; type: string; team?: string; points?: number }[] };
const plan = planGame('match', address);
let state: MatchState | undefined;
const real = createInput();
/** One list of presses for each person, and where in it they are. */
const persons = (Array.isArray(presses) ? [presses] : plan.people.map((id) => presses[id] ?? [])).map((list) => ({ list, at: 0, step: 0 }));
const game = startGame(document.querySelector<HTMLElement>('#game')!, {
  mode: 'match', opening: address.has('opening'), waits: false,
  plan: { ...plan, start() { const running = plan.start(); state = running.match.state; return running; } },
  input: { ...real, lastUsed: () => 'gamepad', padMake: () => 'playstation',
    // Nobody holds a controller here, and the game would stop to ask for it.
    seats: Object.assign(Object.create(real.seats), { missing: () => -1 }),
    command(person = 0) {
      const own = persons[person]!;
      while ((own.list[own.at + 1]?.[0] ?? Infinity) <= own.step) own.at++;
      own.step++;
      return own.list[own.at]![1];
    } },
  onExit() {}, onOver() {},
});

let glide: (Glide & { began: number; from: Vector3; to: Vector3 }) | undefined;
const place = PerspectiveCamera.prototype.updateMatrixWorld;
const ease = (share: number) => share * share * (3 - 2 * share);
// The game puts its camera where it wants it, and says so with this call. Only then can it be moved for the film.
PerspectiveCamera.prototype.updateMatrixWorld = function (force) {
  if (glide && this === seen) {
    const share = ease(Math.min(1, (performance.now() - glide.began) / 1000 / glide.seconds));
    const now = ([a, b]: [number, number]) => a + (b - a) * share;
    const away = glide.from.clone().sub(glide.to).multiplyScalar(now(glide.far));
    away.applyAxisAngle(new Vector3(0, 1, 0), (now(glide.turn ?? [0, 0]) * Math.PI) / 180);
    away.y *= now(glide.high ?? [1, 1]);
    this.position.copy(glide.to).add(away);
    this.lookAt(glide.to);
  } else if (!glide) seen = this;
  place.call(this, force);
};
let seen: PerspectiveCamera | undefined;

window.film = { glide(how) {
  if (!seen) throw new Error('No camera was seen');
  const ahead = seen.getWorldDirection(new Vector3());
  const from = seen.position.clone();
  // Where it looks at the ground.
  glide = { ...how, began: performance.now(), from, to: from.clone().addScaledVector(ahead, (0.8 - from.y) / ahead.y) };
}, tick: () => state?.tick ?? 0, ready: false, different() {
  const now = state;
  if (!now) return 'the match never began';
  // Only what was well before this step, because the score may be a moment behind.
  const wanted = log.filter(({ tick, type }) => (type === 'goal' || type === 'hoop') && tick < now.tick);
  const wrong = Object.keys(now.score).some((team) => now.score[team] !== wanted.filter((each) => each.team === team).reduce((sum, { points = 0 }) => sum + points, 0));
  return wrong ? `this is not the match that was found: it stands at ${Object.values(now.score).join(' to ')}` : '';
} };
void game.ready.then(() => { window.film.ready = true; });
