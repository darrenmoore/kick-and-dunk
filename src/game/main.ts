import { byId } from '../../tools/shared/dom.ts';
import { cfg } from '../content/config.ts';
import { onAnyPress } from '../presentation/audio/presses.ts';
import type { Ending, OwnEnding } from './ending/ending.ts';
import type { Outcome } from './ending/outcome.ts';
import { createInput } from './input/input.ts';
import { openControls } from './menus/controls_screen.ts';
import { openFrontPage } from './menus/front_page.ts';
import { openHowToPlay } from './menus/how_to_play.ts';
import { openSettings } from './menus/settings_card.ts';
import type { TitleScene } from './menus/title_scene.ts';
import { createWipe } from './menus/wipe.ts';
import { settings } from './settings.ts';
import type { Mode, Plan } from './setup.ts';
import { gameAudio } from './sound.ts';

const menu = byId('menu', HTMLElement);
const stage = byId('game', HTMLElement);
const input = createInput();
const wipe = createWipe();
const address = new URLSearchParams(location.search);
const quality = () => (address.get('quality') === 'low' ? 'low' : settings.get().quality);

let scene: TitleScene | undefined;
/** Goes up whenever the title's players are sent away, so that ones still loading then never turn up. */
let sceneNumber = 0;
let drawnFor = quality();

/** Afterwards, because three.js and the arena are most of the download, and the logo and the buttons need neither. */
async function showScene() {
  const wanted = ++sceneNumber;
  scene?.dispose();
  scene = undefined;
  try {
    const { createTitleScene } = await import('./menus/title_scene.ts');
    if (wanted !== sceneNumber) return;
    drawnFor = quality();
    scene = createTitleScene(stage, drawnFor);
    // While the players are still on their way, so that nothing is seen to stop. Whatever she chooses then has less to wait for.
    await Promise.all([import('./play.ts'), import('./ending/ending.ts'), import('./campaign/campaign.ts'), import('./arcade/arcade.ts')]);
  } catch (error) {
    // She can still press a button.
    console.error('The players on the title would not come:', error);
  }
}

function hideScene() {
  sceneNumber++;
  scene?.dispose();
  scene = undefined;
}

settings.onChange(() => {
  if (scene && quality() !== drawnFor) void showScene();
});

/** Whether the menu's music goes with what is on the screen now. */
let isMenuMusicHere = false;

function playMenuMusic() {
  if (isMenuMusicHere && !address.has('mute')) gameAudio().play('menu-music');
}

/** Browsers allow sound only after a press, so the music waits for one, and every press tries again. */
let isPressed = false;
onAnyPress(() => {
  // The music first, because it is what she is waiting for.
  playMenuMusic();
  if (!isPressed && !address.has('mute')) void gameAudio().preload();
  isPressed = true;
});

function showFrontPage(note?: string) {
  const back = () => showFrontPage();
  openFrontPage(menu, {
    input,
    note,
    nextPrize: import('./campaign/next_stop.ts').then(({ nextPrize }) => nextPrize()),
    onCampaign: () => void leaveTitle(openTour),
    onArcade: () => void leaveTitle(() => showSetUp()),
    onPractice: () => void play('practice'),
    onHowToPlay: () => openHowToPlay(menu, { input, onClose: back }),
    onSettings: () => openSettings(menu, { input, onClose: back }),
    onControls: () => openControls(menu, { input, onClose: back }),
  });
}

function showTitle(note?: string) {
  showFrontPage(note);
  void showScene();
  isMenuMusicHere = true;
  if (isPressed) playMenuMusic();
}

let lastChange = Promise.resolve();
/**
 * Sweeps the page away, changes what is there, and sweeps it back. Whatever is asked for during a wipe waits until it is
 * over. Everything 3D is taken away and put up in here, because two such pictures at once are too much for this computer.
 */
function change(behindTheWipe: () => void | Promise<void>, onSeen?: () => void) {
  lastChange = lastChange.then(async () => {
    await wipe.cover();
    try {
      hideScene();
      await behindTheWipe();
      onSeen?.();
    } catch (error) {
      console.error('That did not start:', error);
      showTitle('Oops, that did not start. Try again!');
    }
    await wipe.uncover();
  });
}

/** Everybody on the title jumps, and then it goes on with what she chose. */
async function leaveTitle(then: () => void) {
  if (!address.has('mute')) gameAudio().play('crowd-cheer');
  if (scene) {
    scene.cheer();
    // Long enough to see them jump.
    await new Promise((done) => setTimeout(done, cfg('showcase.cheerMs')));
  }
  then();
}

/** The page is swept away, and the match is there when it comes back. */
async function play(mode: Mode) {
  isMenuMusicHere = false;
  await leaveTitle(() => change(() => {
    menu.replaceChildren();
    return startMatch(mode, true);
  }));
}

/**
 * `opening` is a look round the arena first. Not for a rematch, because she has just been there. `plan` is what she set up in Arcade, and stopping
 * goes back there. Without one it is the usual match, as the address changes it.
 */
async function startMatch(mode: Mode, opening = false, plan?: Plan) {
  isMenuMusicHere = false;
  const { startGame } = await import('./play.ts');
  const game = startGame(stage, {
    input, mode, opening, plan,
    onExit: () => (plan ? void showSetUp(() => game.stop()) : change(() => {
      game.stop();
      showTitle();
    })),
    onOver: (outcome) => showEnding(outcome, mode, () => game.stop(), undefined, plan),
  });
  try {
    await game.ready;
  } catch (error) {
    game.stop();
    throw error;
  }
  input.startFresh();
}

/** How it went, and what she wants to do next. `takeAway` clears what was there before. */
function showEnding(outcome: Outcome, mode: Mode, takeAway?: () => void, ask?: (part: string) => string | null, plan?: Plan) {
  let ending: Ending | undefined;
  change(async () => {
    takeAway?.();
    const { createEnding } = await import('./ending/ending.ts');
    ending = createEnding({
      stage, menu, input, outcome, ask, quality: quality(), mute: address.has('mute'),
      onRematch: () => change(() => {
        ending?.dispose();
        return startMatch(mode, false, plan);
      }),
      onArcade: () => void showSetUp(() => ending?.dispose()),
      onMainMenu: () => change(() => {
        ending?.dispose();
        showTitle();
      }),
      onMusic() {
        isMenuMusicHere = true;
        playMenuMusic();
      },
    });
    await ending.ready;
  }, () => ending?.begin());
}

/** Arcade: the screen where she sets a match up. `takeAway` clears what was there before. What comes next is in arcade/arcade.ts. */
async function showSetUp(takeAway?: () => void) {
  try {
    const { openArcade } = await import('./arcade/arcade.ts');
    openArcade({
      stage, menu, input, address, quality, change,
      play: (plan) => startMatch('match', true, plan),
      onShown: () => music(true),
      onHome: () => showTitle(),
    }, takeAway);
  } catch (error) {
    console.error('Arcade did not open:', error);
    change(() => {
      takeAway?.();
      showTitle('Oops, that did not start. Try again!');
    });
  }
}

/** The tour round the world. What comes after what in it is in campaign/campaign.ts. */
async function showCampaign() {
  // From the title this is all here already.
  const [{ openCampaign }, { startGame }, { createEnding }] = await Promise.all([import('./campaign/campaign.ts'), import('./play.ts'), import('./ending/ending.ts')]);
  openCampaign({
    stage, menu, input, address, quality, change,
    async play(plan: Plan, { onExit, onOver }) {
      const game = startGame(stage, { input, mode: 'match', plan, onExit: () => onExit(game.stop), onOver: (outcome) => onOver(outcome, game.stop) });
      try {
        await game.ready;
      } catch (error) {
        game.stop();
        throw error;
      }
      input.startFresh();
    },
    async end(outcome: Outcome, own: OwnEnding) {
      const ending = createEnding({ stage, menu, input, outcome, own, quality: quality(), mute: address.has('mute'), onRematch() {}, onMainMenu() {}, onMusic: () => music(true) });
      return ending;
    },
    music,
    onHome: () => showTitle(),
  });
}

function openTour() {
  showCampaign().catch((error: unknown) => {
    console.error('The tour did not start:', error);
    showTitle('Oops, that did not start. Try again!');
  });
}

function music(on: boolean) {
  isMenuMusicHere = on;
  if (on) playMenuMusic();
}

/** Straight to an ending, to look at it. The address can also say which `party`, `dance`, `words` and `remember`. */
async function showSample(wanted: string | null) {
  const [{ planGame }, { sampleOutcome }] = await Promise.all([import('./setup.ts'), import('./ending/outcome.ts')]);
  showEnding(sampleOutcome(planGame('match', address), wanted), 'match', undefined, (part) => address.get(part));
}

if (address.has('ending')) void showSample(address.get('ending'));
else if (address.has('campaign')) openTour();
else if (address.has('arcade')) void showSetUp();
else if (address.has('play')) void play(address.get('play') === 'practice' ? 'practice' : 'match');
else showTitle();
