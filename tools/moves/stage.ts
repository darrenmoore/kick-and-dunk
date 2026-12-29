import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { Arena } from '../../src/content/arena.ts';
import type { Character } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { createStepper } from '../../src/core/clock.ts';
import { createCameraCrew } from '../../src/game/camera_crew.ts';
import { createHud } from '../../src/game/hud/hud.ts';
import type { Input } from '../../src/game/input/input.ts';
import { createMatchSounds } from '../../src/game/match_sounds.ts';
import { settings } from '../../src/game/settings.ts';
import { gameAudio } from '../../src/game/sound.ts';
import { createArenaModel } from '../../src/presentation/arena/model.ts';
import { addLights } from '../../src/presentation/lighting.ts';
import { createNudge } from '../../src/presentation/match/nudge.ts';
import { createShow } from '../../src/presentation/match/show.ts';
import { createMatchView, type MatchView } from '../../src/presentation/match/view.ts';
import { createViewport } from '../../src/presentation/viewport.ts';
import type { Command, MatchEvent } from '../../src/simulation/types.ts';
import { el } from '../shared/dom.ts';
import type { Attempt } from './attempt.ts';

/** So that the camera, arms and legs are where they belong when everybody has been put somewhere else. */
const SETTLE = { times: 6, seconds: 0.05, cameraSeconds: 0.5 };
/** Longer than any effect lasts. */
const HURRY = { times: 3, seconds: 20 };
const REACH = { color: '#45dcff', seconds: 1.6, line: 0.05 };

/** The pitch, with the picture, sounds, hints and bar of the game itself. What is played on it is an `Attempt`. */
export function createStage(container: HTMLElement, { arena, cast, input, commands, pace, onStep, onPause }: {
  arena: Arena;
  /** Everybody who may be on the pitch. Hers first. */
  cast: readonly Character[];
  input: Input;
  /** Asked once for each step. */
  commands(): { hers: Command; friends: Command };
  /** How fast it runs, from 0 to 1. Asked for every picture. */
  pace(): number;
  onStep(attempt: Attempt): void;
  onPause(): void;
}) {
  const address = new URLSearchParams(location.search);
  // Near enough to see what the feet do, whatever she likes in a match. The button for the view still works.
  if (!address.has('view')) address.set('view', 'close');
  const quality = address.get('quality') === 'low' ? 'low' : settings.get().quality;
  const [mine] = cast;
  if (!mine) throw new Error('There is nobody to do the moves');
  const { team } = mine;

  const picture = el('div', { className: 'picture' });
  container.append(picture);
  const viewport = createViewport(picture, draw, { keepsUp: true });
  viewport.setQuality(quality);
  viewport.canvas.setAttribute('role', 'img');
  viewport.canvas.ariaLabel = 'The practice pitch';
  const { scene, camera } = viewport;
  addLights(scene, arena.light, Math.hypot(arena.pitch.length, arena.pitch.width) / 2 + arena.goal.depth + 1);
  const ground = createArenaModel(arena, quality);
  const crew = createCameraCrew({ arena, camera, picture, people: () => [mine.id], towards: () => 'right', input, address });
  const nudge = createNudge(settings.get);
  /** While what is left of the last go is hurried away. */
  let isHushed = false;
  const show = createShow({
    arena, camera, quality, settings: settings.get, myTeam: team, numberOf: (id) => cast.find((each) => each.id === id)?.number,
    onFirework: () => { if (!isHushed) play('firework'); },
  });
  const reach = new Mesh(new RingGeometry(1 - REACH.line, 1, 72), new MeshBasicMaterial({ color: REACH.color, side: DoubleSide, transparent: true, depthWrite: false }));
  reach.rotation.x = -Math.PI / 2;
  reach.visible = false;
  let reachFor = 0;
  scene.add(ground.object, show.object, reach);
  const hud = createHud({ teams: [team], people: [{ id: mine.id, team, name: mine.name, color: '', hands: input }], onPause, moves: { [team]: cfg('tricks.usual') } });
  hud.element.append(...crew.onTop);
  picture.append(hud.element);

  // Browsers let nothing be heard before the first press on the page.
  const mayBeHeard = () => !address.has('mute') && navigator.userActivation.hasBeenActive;
  let sounds: ReturnType<typeof createMatchSounds> | undefined;
  const play = (id: string) => { if (mayBeHeard()) gameAudio().play(id); };

  let attempt: Attempt | undefined;
  let before: Attempt['match']['state'] | undefined;
  let view: MatchView | undefined;
  let seenPlayers = '';
  let stepper = createStepper(cfg('game.simulation.stepsPerSecond'));
  let share = 0;
  let owed = 0;

  function onEvent(event: MatchEvent) {
    if (!attempt) return;
    const { state } = attempt.match;
    if (mayBeHeard() && !sounds) {
      void gameAudio().preload();
      sounds = createMatchSounds(gameAudio(), { myTeam: team, mine: mine?.id, panOf: crew.panOf });
    }
    sounds?.onEvent(event, state);
    hud.onEvent(event);
    nudge.onEvent(event);
    crew.onEvent(event, state);
    show.onEvent(event, state);
    view?.onEvent(event);
    if (event.type === 'goal' || event.type === 'hoop') ground.onScore(event.side);
  }

  function step() {
    if (!attempt) return;
    before = structuredClone(attempt.match.state);
    const { hers, friends } = commands();
    attempt.step(hers, friends).forEach(onEvent);
    onStep(attempt);
  }

  function draw(seconds: number) {
    if (input.pressed('pause')) onPause();
    if (input.pressed('view')) crew.change();
    // A press on a button of the page may have put another one in its place.
    const now = attempt;
    if (!now || !before || !view) return;
    const single = owed;
    const stepLasts = 1 / cfg('game.simulation.stepsPerSecond');
    let moved = single * stepLasts;
    if (single) {
      owed = 0;
      for (let i = 0; i < single; i++) step();
      share = 1;
    } else if (pace() > 0) {
      moved = seconds * pace();
      const { steps, between } = stepper.advance(moved * show.pace);
      for (let i = 0; i < steps && attempt === now; i++) step();
      if (attempt === now) share = between;
    }
    if (!attempt) return;
    const { state } = attempt.match;
    crew.update(before, state, share, moved);
    nudge.apply(camera, moved, crew.near);
    camera.updateMatrixWorld();
    view.draw(before, state, share, moved);
    ground.update(moved);
    show.draw(before, state, share, moved);
    reachFor = Math.max(0, reachFor - seconds);
    reach.visible = reachFor > 0;
    const { x, y, z } = attempt.her.position;
    reach.position.set(x, y + 0.04, z);
    sounds?.update(state);
    hud.update(attempt.match, moved);
  }

  return {
    /** Puts another one in place of what is going on. */
    play(next: Attempt) {
      attempt = next;
      const { state } = next.match;
      before = structuredClone(state);
      stepper = createStepper(cfg('game.simulation.stepsPerSecond'));
      share = 0;
      // Or the confetti of the last go would still come down over this one. A little later new ones may have set off, so more than once.
      isHushed = true;
      for (let i = 0; i < HURRY.times; i++) show.draw(before, state, 0, HURRY.seconds);
      isHushed = false;
      // The same for big words. Making another HUD would take two seconds.
      for (const animation of hud.element.getAnimations({ subtree: true })) if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
      if (seenPlayers !== next.players.join()) {
        seenPlayers = next.players.join();
        view?.dispose();
        view?.object.removeFromParent();
        view = createMatchView(cast.filter(({ id }) => next.players.includes(id)), { people: [next.her.id], camera, home: crew.home });
        scene.add(view.object);
      }
      for (let i = 0; i < SETTLE.times; i++) {
        crew.update(before, state, 0, SETTLE.cameraSeconds);
        view?.draw(before, state, 0, SETTLE.seconds);
      }
    },
    /** Exactly one, however fast it runs, also while it stands still. */
    oneStep() { owed++; },
    /** A ring round her, for a moment. */
    showReach(metres: number) {
      reach.scale.setScalar(metres);
      reachFor = REACH.seconds;
    },
    ready: () => viewport.prepare(),
  };
}
