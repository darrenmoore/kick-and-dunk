import { el } from '../../tools/shared/dom.ts';
import { cfg } from '../content/config.ts';
import { createStepper } from '../core/clock.ts';
import { createArenaModel } from '../presentation/arena/model.ts';
import { addLights } from '../presentation/lighting.ts';
import bigWords from '../presentation/graphics/big-words.ts';
import { addGraphic } from '../presentation/library/graphic.ts';
import { takeLettersOut } from '../presentation/library/lettering.ts';
import { createNudge } from '../presentation/match/nudge.ts';
import { createShow } from '../presentation/match/show.ts';
import { colorOfPerson } from '../presentation/match/player.ts';
import { createMatchView } from '../presentation/match/view.ts';
import { createWay } from '../presentation/match/way.ts';
import { createViewport } from '../presentation/viewport.ts';
import type { Command, MatchEvent, Side } from '../simulation/types.ts';
import { createCameraCrew } from './camera_crew.ts';
import { createThrills } from './excitement/thrills.ts';
import { createHud } from './hud/hud.ts';
import { openPauseCard } from './hud/pause_card.ts';
import type { Input } from './input/input.ts';
import { createMatchSounds } from './match_sounds.ts';
import { type Outcome, outcomeOf } from './ending/outcome.ts';
import { createStory } from './ending/story.ts';
import { keepGame } from './saved/keep_game.ts';
import { settings } from './settings.ts';
import { type Mode, type Plan, planGame } from './setup.ts';
import { gameAudio } from './sound.ts';
import { createWorkbench } from './tuning/workbench.ts';

/** Long enough for everything behind the words to have been seen once. */
const FIRST_WORDS_MS = 450;

/**
 * Shows the big words once behind the loading picture. The browser takes up to a quarter of a second to work out how to
 * paint them the first time, and that would be in the middle of her first goal.
 */
async function showWordsOnce(picture: HTMLElement) {
  const layer = el('div', { className: 'hud', ariaHidden: 'true' });
  picture.append(layer);
  addGraphic(layer, bigWords).show({ text: 'Goal!' });
  await new Promise((done) => setTimeout(done, FIRST_WORDS_MS));
  layer.remove();
}

export interface Game {
  /** When everything a match can show has been made ready and the first picture is there. Keep something in front until then. */
  ready: Promise<void>;
  stop(): void;
}

/**
 * Puts a game on the screen and runs it. Who plays is decided in setup.ts. For checks, the address can also say
 * `quality=low`, `view=close`, `mute` and `debug`.
 */
export function startGame(container: HTMLElement, { input, onExit, onOver, mode, opening = false, plan: decided }: {
  input: Input;
  /** She chose to stop. */
  onExit(): void;
  /** The match has ended and "Full time!" has been read. Called once. */
  onOver(outcome: Outcome): void;
  mode: Mode;
  /** A look round the arena before the first kick-off of a match. */
  opening?: boolean;
  /** Who plays whom, when that has been decided already, as in the campaign. */
  plan?: Plan;
}): Game {
  const address = new URLSearchParams(location.search);
  const quality = () => (address.get('quality') === 'low' ? 'low' : settings.get().quality);
  const plan = decided ?? planGame(mode, address);
  const { arena, cast, mine, people: ids, teams, rules, goal } = plan;
  /** With two, each has what they said they wanted to play on. On her own she has everything there is. */
  const isShared = ids.length > 1;

  const { match, others, recipe } = plan.start();
  const kept = keepGame({ recipe, state: match.state, cast, mode, address });
  const people = ids.map((id, i) => {
    const { team = '', name = '' } = cast.find((each) => each.id === id) ?? {};
    const [end, ...more] = recipe.setup.attacks[team] ?? [];
    return {
      id, team, name, color: colorOfPerson(i), hands: isShared ? input.handsOf(i) : input,
      /** Where they score, if it is only one. */
      goal: more.length ? undefined : end,
      // Each match has more to tell about one than about the other, and the ending is about whoever won.
      story: createStory({ mine: id, players: cast, rules }),
    };
  });
  const goalOf = (id: string): Side | undefined => people.find((each) => each.id === id)?.goal;
  /** Whom the crowd is for: her team, and also the other one if a person plays in it. */
  const ours = [...new Set(people.map(({ team }) => team))];
  const command = (): Record<string, Command> => (isShared ? Object.fromEntries(ids.map((id, i) => [id, input.command(i)])) : { [mine]: input.command() });
  let before = structuredClone(match.state);
  let share = 0;
  let paused = false;
  /** Nothing happens until she can see it. */
  let begun = false;
  let sinceOver = 0;
  /** Something else is about to take its place. */
  let leaving = false;
  const stepper = createStepper(cfg('game.simulation.stepsPerSecond'));

  const picture = el('div', { className: 'picture' });
  const screen = el('div', { className: 'play' }, picture);
  container.append(screen);
  const viewport = createViewport(picture, drawFrame, { keepsUp: true });
  viewport.canvas.setAttribute('role', 'img');
  viewport.canvas.ariaLabel = 'The game';
  const { scene, camera } = viewport;
  addLights(scene, arena.light, Math.hypot(arena.pitch.length, arena.pitch.width) / 2 + arena.goal.depth + 1);
  let drawnFor = quality();
  viewport.setQuality(drawnFor);
  const ground = createArenaModel(arena, drawnFor);
  const crew = createCameraCrew({
    arena, says: recipe.computer?.style && cfg(`difficulty.says.${recipe.computer.style}`), camera, picture, people: () => ids, towards: goalOf, input, address,
  });
  const view = createMatchView(cast, { people: ids, camera, home: crew.home });
  scene.add(ground.object, view.object);
  const ways = people.flatMap(({ id, goal: end, color }) => (goal && end ? [createWay({ arena, goal: end, mine: id, settings: settings.get, ...(isShared ? { color } : {}) })] : []));
  for (const way of ways) scene.add(way.object);
  const nudge = createNudge(settings.get);

  const audio = address.has('mute') ? undefined : gameAudio();
  void audio?.preload();
  audio?.play('match-music');
  const sounds = audio && createMatchSounds(audio, { myTeam: ours, mine: ids, rules, panOf: crew.panOf });

  const makeShow = () => {
    const made = createShow({
      // In practice play goes on after a score, so the camera does not go back to the whole pitch.
      arena, camera, home: rules && crew.home, quality: drawnFor, settings: settings.get, myTeam: ours, numberOf: (id) => cast.find((each) => each.id === id)?.number, onFirework: () => audio?.play('firework'),
    });
    scene.add(made.object);
    return made;
  };
  let show = makeShow();
  /** For what is shown and said, never for the match itself. */
  const luck = Number(address.get('seed') ?? Date.now());
  const thrills = createThrills({
    setup: recipe.setup, myTeam: ours, people: recipe.people, audio, show: () => show, ground, luck,
  });

  const hud = createHud({ teams, people, onPause: pause, rules, goal, moves: recipe.setup.moves, luck });
  const workbench = createWorkbench({ arena, scene, open: address.has('debug'), computer: recipe.computer });
  hud.element.append(...crew.onTop);
  picture.append(hud.element);
  screen.append(workbench.element);

  function onEvent(event: MatchEvent) {
    sounds?.onEvent(event, match.state);
    hud.onEvent(event);
    nudge.onEvent(event);
    crew.onEvent(event, match.state);
    show.onEvent(event, match.state);
    view.onEvent(event);
    if (event.type === 'goal' || event.type === 'hoop') ground.onScore(event.side);
    if (event.type === 'post' && event.strength > cfg('effects.hitsFrom')) ground.onClang(event.at.x < 0 ? 'left' : 'right');
  }

  function play(seconds: number) {
    const started = performance.now();
    // Fewer steps in slow motion, never different ones, so that it changes nothing about the match.
    const { steps, between } = stepper.advance(seconds * show.pace);
    share = between;
    for (let i = 0; i < steps; i++) {
      before = structuredClone(match.state);
      const commands = { ...others(match.state), ...command() };
      const events = match.step(commands);
      kept?.step(commands, events);
      for (const { story } of people) story.step(events, match.state);
      events.forEach(onEvent);
      thrills.step(before, match.state, events);
    }
    if (steps) workbench.stepped((performance.now() - started) / steps);
  }

  function drawFrame(seconds: number) {
    if (!paused && (input.pressed('pause') || (isShared && begun && input.seats.missing() >= 0))) pause();
    if (begun && !paused && input.pressed('view')) crew.change();
    const seen = begun && !paused ? seconds : 0;
    // The match waits for the opening, but nothing in the picture does.
    const moved = crew.holds ? 0 : seen;
    if (moved) play(seconds);
    if (match.state.clock?.phase === 'over' && !leaving) {
      sinceOver += moved;
      if (sinceOver > cfg('ending.fullTimeSeconds')) leave(() => onOver({ ...outcomeOf(plan, match.state, people.map(({ story }) => story.tell())), game: kept?.number }));
    }
    crew.update(before, match.state, share, seen);
    nudge.apply(camera, seen, crew.near);
    camera.updateMatrixWorld();
    view.draw(before, match.state, share, seen);
    for (const way of ways) way.draw(match.state, seen);
    ground.update(seconds);
    show.draw(before, match.state, share, seen);
    thrills.update(seen);
    sounds?.update(match.state);
    hud.update(match, moved);
    workbench.update(match.state, seconds, viewport.drawCalls(), thrills);
  }

  function leave(then: () => void) {
    leaving = true;
    plan.left?.(match.state);
    then();
  }

  function pause() {
    if (paused || leaving) return;
    paused = true;
    picture.classList.add('paused');
    audio?.setHype(0);
    kept?.send();
    openPauseCard(picture, {
      input, people,
      game: kept?.number,
      title() {
        const gone = isShared ? people[input.seats.missing()] : undefined;
        return gone && `${gone.name}, press a button on your controller!`;
      },
      onCarryOn() {
        paused = false;
        picture.classList.remove('paused');
        audio?.setHype(1);
        input.startFresh();
      },
      onStop: () => leave(onExit),
    });
  }
  const onHidden = () => {
    if (document.hidden) pause();
  };
  document.addEventListener('visibilitychange', onHidden);

  // Changed in the pause menu, so nobody minds the moment it takes.
  const forgetSettings = settings.onChange(() => {
    if (quality() === drawnFor) return;
    drawnFor = quality();
    viewport.setQuality(drawnFor);
    ground.show(arena, drawnFor);
    show.dispose();
    show = makeShow();
    void viewport.prepare();
  });

  async function getReady() {
    await Promise.all([viewport.prepare(), showWordsOnce(picture)]);
    begun = true;
    if (opening && rules) crew.open();
  }

  drawFrame(0);
  return {
    ready: getReady(),
    stop() {
      kept?.stop();
      document.removeEventListener('visibilitychange', onHidden);
      forgetSettings();
      sounds?.stop();
      audio?.stop('match-music');
      thrills.stop();
      audio?.setHype(1);
      workbench.dispose();
      crew.dispose();
      show.dispose();
      for (const way of ways) way.dispose();
      view.dispose();
      ground.dispose();
      viewport.dispose();
      takeLettersOut(screen);
      screen.remove();
    },
  };
}
