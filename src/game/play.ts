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
import { createSurpriseView } from '../presentation/match/surprises.ts';
import { createWay } from '../presentation/match/way.ts';
import { createViewport } from '../presentation/viewport.ts';
import { handedOver, steeredBy } from '../simulation/steering.ts';
import type { Command, MatchEvent, MatchState, Side } from '../simulation/types.ts';
import { createCameraCrew } from './camera_crew.ts';
import { createThrills } from './excitement/thrills.ts';
import { createHud } from './hud/hud.ts';
import { openPauseCard } from './hud/pause_card.ts';
import type { Input } from './input/input.ts';
import { createMatchSounds } from './match_sounds.ts';
import { createMatchStart } from './match_start.ts';
import { type Outcome, outcomeOf } from './ending/outcome.ts';
import { createStory } from './ending/story.ts';
import { createReplay } from './replay/replay.ts';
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
  // With the plate for points, which only a hoop has: its glow takes as long as the words.
  addGraphic(layer, bigWords).show({ text: 'Goal!', points: 2 });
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
export function startGame(container: HTMLElement, { input, onExit, onOver, onStep, mode, opening = false, waits = true, replays = false, plan: decided }: {
  input: Input;
  /** She chose to stop. */
  onExit(): void;
  /** The match has ended and "Full time!" has been read. Called once. */
  onOver(outcome: Outcome): void;
  /** After each step of the match, for whoever wants to know what happens in it. */
  onStep?(events: readonly MatchEvent[], state: MatchState): void;
  mode: Mode;
  /** A look round the arena before the first kick-off of a match. */
  opening?: boolean;
  /** A match begins only when somebody presses something. False is for a film, where nobody can. */
  waits?: boolean;
  /** Great goals and hoops of a match are seen once more. */
  replays?: boolean;
  /** Who plays whom, when that has been decided already, as in the campaign. */
  plan?: Plan;
}): Game {
  const address = new URLSearchParams(location.search);
  const quality = () => (address.get('quality') === 'low' ? 'low' : settings.get().quality);
  const plan = decided ?? planGame(mode, address);
  const { arena, cast, mine, people: ids, teams, rules, goal } = plan;
  /** With two, each has what they said they wanted to play on. On her own she has everything there is. */
  const isShared = ids.length > 1;
  input.setPeople(ids.length);

  const { match, others, notes, recipe } = plan.start(settings.get());
  const kept = keepGame({ recipe, state: match.state, cast, mode, address });
  /** Whomever each of them is playing now. The same list all through the match, so whoever was given it sees every change. */
  const bodies = [...ids];
  const people = ids.map((id, i) => {
    const { team = '', name = '' } = cast.find((each) => each.id === id) ?? {};
    const [end, ...more] = recipe.setup.attacks[team] ?? [];
    return {
      id, team, name, color: colorOfPerson(i), changes: recipe.setup.switching?.how[id] !== undefined, hands: isShared ? input.handsOf(i) : input,
      /** Where they score, if it is only one. */
      goal: more.length ? undefined : end,
      // Each match has more to tell about one than about the other, and the ending is about whoever won.
      story: createStory({ mine: id, players: cast, rules }),
    };
  });
  const goalOf = (body: string): Side | undefined => people[bodies.indexOf(body)]?.goal;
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
    arena, says: recipe.computer?.style && cfg(`difficulty.says.${recipe.computer.style}`), camera, picture, people: () => bodies, towards: goalOf, input, address,
  });
  const view = createMatchView(cast, { people: ids, camera, home: crew.home, attacks: recipe.setup.attacks, quality: drawnFor, ...(rules ? { names: () => crew.showing === undefined } : {}) });
  scene.add(ground.object, view.object);
  const ways = people.flatMap(({ id, goal: end, color }) => (goal && end ? [createWay({ arena, goal: end, mine: id, settings: settings.get, ...(isShared ? { color } : {}) })] : []));
  for (const way of ways) scene.add(way.object);
  const surprises = recipe.setup.surprises && createSurpriseView({ arena, camera, settings: settings.get });
  if (surprises) scene.add(surprises.object);
  const nudge = createNudge(settings.get);

  const audio = address.has('mute') ? undefined : gameAudio();
  void audio?.preload();
  audio?.play('match-music');
  const sounds = audio && createMatchSounds(audio, { myTeam: ours, mine: bodies, rules, panOf: crew.panOf });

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
    setup: recipe.setup, myTeam: ours, people: bodies, audio, show: () => show, ground, luck,
  });

  const replay = rules && replays ? createReplay({
    arena, ours, camera, picture, input, settings: () => ({ ...settings.get(), view: crew.view }),
    onCut(isReplay) {
      view.cut(isReplay);
      show.cut(isReplay);
    },
    onEvent: (event, state) => show.onEvent(event, state),
    onNet: ground.onClang,
  }) : undefined;
  if (replay) picture.append(replay.veil);

  const hud = createHud({ teams, people, onPause: pause, rules, goal, moves: recipe.setup.moves, surprises: recipe.setup.surprises !== undefined, luck });
  const workbench = createWorkbench({ arena, scene, open: address.has('debug'), computer: recipe.computer });
  picture.append(workbench.thoughts);
  hud.element.append(...crew.onTop, ...(replay ? [replay.sign] : []));
  picture.append(hud.element);
  const start = rules && waits ? createMatchStart({ input, layer: hud.element, audio }) : undefined;
  screen.append(workbench.element);

  function onEvent(event: MatchEvent) {
    sounds?.onEvent(event, match.state);
    hud.onEvent(event);
    nudge.onEvent(event);
    crew.onEvent(event, match.state);
    show.onEvent(event, match.state);
    surprises?.onEvent(event);
    view.onEvent(event);
    if (event.type === 'goal' || event.type === 'hoop') ground.onScore(event.side);
    if (event.type === 'post' && event.strength > cfg('effects.hitsFrom')) ground.onClang(event.at.x < 0 ? 'left' : 'right');
  }

  /** The next match has others. */
  const seenSurprises: string[] = [];
  function play(seconds: number) {
    const started = performance.now();
    // Fewer steps in slow motion, never different ones, so that it changes nothing about the match.
    const { steps, between } = stepper.advance(seconds * show.pace);
    share = between;
    for (let i = 0; i < steps; i++) {
      if (replay?.begins(match.state)) return void (share = 1);
      before = structuredClone(match.state);
      const presses = command();
      const events = match.step({ ...others(match.state), ...handedOver(match.state, presses) });
      kept?.step(presses, events);
      replay?.step(before, events);
      for (const { story } of people) story.step(events, match.state);
      onStep?.(events, match.state);
      events.forEach(onEvent);
      for (const event of events) if (event.type === 'surprise' && event.stage === 'here') seenSurprises.push(event.surprise);
      thrills.step(before, match.state, events);
      // Last, because everything in this step was done by whomever they were.
      ids.forEach((id, i) => void (bodies[i] = steeredBy(match.state, id)));
    }
    if (steps) workbench.stepped((performance.now() - started) / steps);
  }

  function drawFrame(seconds: number) {
    // First, because the buttons are read again for each question: then pause is never taken for a start.
    const isAsked = start?.asked(begun && !paused && !crew.holds ? seconds : 0);
    if (!paused && (input.pressed('pause') || (isShared && begun && input.seats.missing() >= 0))) pause();
    else if (isAsked) start?.begin();
    if (begun && !paused && !replay?.isOn && !start?.holds && input.pressed('view')) crew.change();
    const seen = begun && !paused ? seconds : 0;
    // The match waits for the opening, for somebody to start it and for a replay, but nothing in the picture does.
    const moved = crew.holds || start?.holds || replay?.isOn ? 0 : seen;
    if (moved) play(seconds);
    if (match.state.clock?.phase === 'over' && !leaving) {
      sinceOver += moved;
      if (sinceOver > cfg('ending.fullTimeSeconds')) leave(() => onOver({ ...outcomeOf(plan, match.state, people.map(({ story }) => story.tell())), game: kept?.number }));
    }
    const again = replay?.show(seen);
    const drawn = again ?? { before, now: match.state, share };
    if (!again) {
      crew.update(before, match.state, share, seen);
      nudge.apply(camera, seen, crew.near);
    }
    camera.updateMatrixWorld();
    view.draw(drawn.before, drawn.now, drawn.share, seen);
    for (const way of ways) way.draw(match.state, seen);
    surprises?.draw(drawn.now, seen);
    ground.update(seconds);
    show.draw(drawn.before, drawn.now, drawn.share, seen);
    thrills.update(seen);
    sounds?.update(match.state);
    hud.update(match, moved);
    workbench.update(match.state, seconds, viewport.drawCalls(), thrills, { notes, camera });
  }

  function leave(then: () => void) {
    leaving = true;
    plan.left?.(match.state, seenSurprises);
    then();
  }

  function pause() {
    if (paused || leaving) return;
    paused = true;
    picture.classList.add('paused');
    audio?.setHype(0);
    kept?.send();
    openPauseCard(picture, {
      input,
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
      input.setPeople(1);
      document.removeEventListener('visibilitychange', onHidden);
      forgetSettings();
      sounds?.stop();
      audio?.stop('match-music');
      thrills.stop();
      audio?.setHype(1);
      workbench.dispose();
      crew.dispose();
      start?.dispose();
      replay?.dispose();
      show.dispose();
      for (const way of ways) way.dispose();
      surprises?.dispose();
      view.dispose();
      ground.dispose();
      viewport.dispose();
      takeLettersOut(screen);
      screen.remove();
    },
  };
}
