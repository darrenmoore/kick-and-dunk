import type { PerspectiveCamera } from 'three';
import { el } from '../../../tools/shared/dom.ts';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { cameraView } from '../../content/lookup.ts';
import { createReplayShot } from '../../presentation/camera/replay_shot.ts';
import type { MatchEvent, MatchState, Side } from '../../simulation/types.ts';
import { createAnyPress } from '../input/any_press.ts';
import type { Input } from '../input/input.ts';
import type { Settings } from '../settings.ts';
import { createReel, type Kept, paceAt, type Scene } from './reel.ts';
import './replay.css';

/** Two steps of a moment ago, for drawing in place of the match. */
export interface Again { before: MatchState; now: MatchState; share: number }

/** Only what everybody did. What a button would do and where a pass will come down was help for playing. */
const plainly = ({ state, events }: Kept): Kept => ({
  events, state: { ...state, players: state.players.map((player) => ({ ...player, charge: 0, can: {} })), hype: {}, meeting: {}, asks: {}, surprise: null, next: {} },
});

/**
 * Shows a great goal or hoop of her team once more, from beside it. It comes just before everybody goes back for the kick-off, and until it is over
 * or somebody presses anything, the match takes no steps, as in a pause. It only reads the match.
 */
export function createReplay({ arena, ours, camera, picture, input, settings, onCut, onEvent, onNet }: {
  arena: Arena;
  /** The teams with a person in them. */
  ours: readonly string[];
  camera: PerspectiveCamera;
  /** Says `replay` in `data-moment` while it is on. */
  picture: HTMLElement;
  input: Input;
  settings(): Settings;
  /** Everybody is somewhere else all at once: at the beginning, and when it is over. */
  onCut(isReplay: boolean): void;
  /** What happened just then, for its sparks. Never a score: it counts once. */
  onEvent(event: MatchEvent, state: MatchState): void;
  /** The ball is in the net of this end again. */
  onNet(side: Side): void;
}) {
  const reel = createReel({ ours });
  const press = createAnyPress(input);
  const sign = el('p', { className: 'replay-sign' }, 'Replay');
  sign.setAttribute('role', 'status');
  sign.hidden = true;
  const veil = el('div', { className: 'replay-veil', ariaHidden: 'true' });
  let scene: Scene | undefined;
  let shot: ReturnType<typeof createReplayShot> | undefined;
  /** Where it is, in steps from the first. */
  let at = 0;
  /** Seconds until the picture changes over. */
  let coming = 0;
  /** From 0 to 1: how much of the picture is covered, so that nothing leaps. */
  let covered = 0;

  /** In a calmer picture and in Whole pitch no camera moves. */
  const mayShow = () => !settings().calm && !cameraView(settings().view).still;

  function draw(): void {
    veil.style.opacity = String(covered);
    veil.hidden = covered <= 0;
  }

  function end(): void {
    const isSeen = coming <= 0;
    scene = shot = undefined;
    sign.hidden = true;
    press.stop();
    if (isSeen) {
      covered = 1;
      onCut(false);
    }
    // Or the press that skipped it, or one while the picture was changing over, would also shoot.
    input.startFresh();
  }
  draw();

  return {
    /** Goes over the picture, and the sign on top of everything. */
    veil,
    sign,
    /** The match has to wait. */
    get isOn() { return scene !== undefined; },
    /** After every step of the match, with a copy of how it was before that nobody changes any more. */
    step: reel.step,
    /** Ask before every step. True if there is something to be seen again first. */
    begins({ clock }: MatchState): boolean {
      const step = 1 / cfg('game.simulation.stepsPerSecond');
      // With the next step the kick-off, half time or the end would begin.
      if (scene || clock?.phase !== 'scored' || clock.phaseTime + step <= cfg('game.match.scoredSeconds')) return false;
      const found = reel.take(mayShow());
      if (!found) return false;
      scene = { ...found, steps: found.steps.map(plainly) };
      shot = createReplayShot(arena, found.score);
      at = 0;
      coming = cfg('camera.replay.fadeSeconds');
      press.start();
      return true;
    },
    /**
     * Once a picture. `seconds` is real time, and 0 while paused. Gives what to draw in place of the match and puts the camera there, or nothing
     * if the match itself is to be seen.
     */
    show(seconds: number): Again | undefined {
      const { fadeSeconds } = cfg('camera.replay');
      covered = Math.min(1, Math.max(0, covered + (scene && coming > 0 ? seconds : -seconds) / fadeSeconds));
      // Not before there is something to skip: she is often still pressing away when it begins.
      if (scene && ((coming <= 0 && press.came(seconds)) || !mayShow())) end();
      // The pause card is up, and she has just chosen a calmer picture on it. Nothing may cover the match until she carries on.
      if (!scene && seconds === 0) covered = 0;
      if (scene && coming > 0) {
        coming -= seconds;
        if (coming <= 0) {
          covered = 1;
          sign.hidden = false;
          onCut(true);
        }
      } else if (scene) {
        const { steps } = scene;
        const perSecond = cfg('game.simulation.stepsPerSecond');
        const was = Math.floor(at);
        at += seconds * perSecond * paceAt((at - scene.at) / perSecond);
        for (let i = was; i < Math.min(Math.floor(at), steps.length - 1); i++) {
          const after = steps[i + 1]?.state;
          for (const event of steps[i]?.events ?? []) {
            if (event.type === 'goal' || event.type === 'hoop') onNet(event.side);
            else if (after) onEvent(event, after);
          }
        }
        if (at >= steps.length - 1) end();
      }
      draw();
      if (!scene || !shot || coming > 0) return undefined;
      if (picture.dataset.moment !== 'replay') picture.dataset.moment = 'replay';
      const i = Math.min(Math.floor(at), scene.steps.length - 2);
      const [before, now] = [scene.steps[i]?.state, scene.steps[i + 1]?.state];
      if (!before || !now) return undefined;
      const share = Math.min(1, at - i);
      const ball = scene.score.ball;
      const [from, to] = [before, now].map(({ balls }) => balls.find(({ id }) => id === ball)?.position);
      if (from && to) shot.place(camera, { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share });
      return { before, now, share };
    },
    dispose: press.stop,
  };
}
export type Replay = ReturnType<typeof createReplay>;
