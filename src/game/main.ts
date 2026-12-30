import { byId } from '../../tools/shared/dom.ts';
import { cfg } from '../content/config.ts';
import { onAnyPress } from '../presentation/audio/presses.ts';
import type { Step } from './arcade/people.ts';
import { playAlone } from './arcade/two.ts';
import type { Ending, OwnEnding } from './ending/ending.ts';
import type { Outcome } from './ending/outcome.ts';
import { createInput } from './input/input.ts';
import { openFrontPage, type Way } from './menus/front_page.ts';
import { openAsk } from './menus/pieces/ask.ts';
import { openSettings } from './menus/settings/settings.ts';
import type { TitleScene } from './menus/title_scene.ts';
import { createWipe } from './menus/wipe.ts';
import { type Profile, profiles } from './profiles/profiles.ts';
import { settings } from './settings.ts';
import type { Mode, Plan } from './setup.ts';
import { gameAudio } from './sound.ts';
import { learnt } from './training/kept.ts';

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
    await Promise.all([import('./play.ts'), import('./ending/ending.ts'), import('./campaign/campaign.ts'), import('./arcade/arcade.ts'), import('./arcade/people.ts'), import('./training/training.ts')]);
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
  if (!isPressed && !address.has('mute')) {
    // The name of the game, once. A browser lets nothing be heard before this.
    if (isMenuMusicHere) gameAudio().play('say-title');
    void gameAudio().preload();
  }
  isPressed = true;
});

/** `from` is the button that she pressed to leave, when she comes back. */
function showFrontPage(note?: string, from?: Way) {
  const now = profiles.now();
  openFrontPage(menu, {
    input,
    note,
    from,
    nextPrize: import('./campaign/next_stop.ts').then(({ nextPrize }) => nextPrize()),
    onCampaign: () => learnFirst('Campaign', () => void leaveTitle(openTour)),
    onArcade: () => learnFirst('Arcade', () => void askPeople('many')),
    onPractice: () => void leaveTitle(() => showPractice()),
    onProfiles: () => void showProfiles(),
    ...(now ? { playing: { name: now.club.name, color: now.color, face: import('./profiles/faces.ts').then(({ profileFaces }) => profileFaces([now]).get(now.id)) } } : {}),
    onSettings: () => openSettings(menu, { input, onClose: () => showFrontPage(undefined, 'Settings') }),
  });
}

/** Before the first match on this computer she may learn the tricks. It is asked until she has answered once. */
function learnFirst(from: Way, go: () => void) {
  if (!learnt.mayAsk()) return go();
  const answer = (then: () => void) => () => {
    learnt.asked();
    then();
  };
  openAsk(menu, {
    input, question: 'Learn the tricks first?', words: 'The coach can show you how!',
    yes: { name: 'Show me!', icon: 'star', onPress: answer(() => void leaveTitle(() => showPractice())) },
    other: { name: 'Just play', icon: 'play', onPress: answer(go) },
    onBack: () => showFrontPage(undefined, from),
  });
}

function showTitle(note?: string, from?: Way) {
  showFrontPage(note, from);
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
    // They are in the air when the wipe comes over them.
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
async function startMatch(mode: Mode, opening = false, plan?: Plan, onExit?: (stop: () => void) => void) {
  isMenuMusicHere = false;
  const { startGame } = await import('./play.ts');
  const game = startGame(stage, {
    input, mode, opening, plan, replays: true,
    onExit: () => (onExit ? onExit(game.stop) : plan ? void showSetUp(() => game.stop()) : change(() => {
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
      onMusic() {
        isMenuMusicHere = true;
        playMenuMusic();
      },
    });
    await ending.ready;
  }, () => ending?.begin());
}

/** The questions of Arcade before the match itself: how many, and who. They lie over the title. */
async function askPeople(from: Step) {
  try {
    const { openPeople } = await import('./arcade/people.ts');
    openPeople(menu, { input, from, mute: address.has('mute'), onBack: () => showFrontPage(undefined, 'Arcade'), onDone: () => void leaveTitle(() => showSetUp()) });
  } catch (error) {
    console.error('Who plays could not be asked:', error);
    showFrontPage('Oops, that did not start. Try again!');
  }
}

/** Everybody who plays on this computer. Pressing somebody makes it them who plays, and there they can dress up. */
async function showProfiles() {
  try {
    const [{ openWho }, { openNewPlayer }] = await Promise.all([import('./profiles/who_page.ts'), import('./profiles/new_player.ts')]);
    const open = (id: string) => {
      playAlone();
      profiles.play(id);
      void leaveTitle(() => void showMyPlayer());
    };
    const somebodyNew = (onBack: () => void) => openNewPlayer(menu, { input, question: 'Who are you?', onDone: ({ id }) => open(id), onBack });
    if (!profiles.all().length) return somebodyNew(() => showFrontPage(undefined, 'Teams'));
    openWho(menu, { input, question: 'Whose team is playing?', onPick: open, onNew: () => somebodyNew(() => void showProfiles()), onBack: () => showFrontPage(undefined, 'Teams') });
  } catch (error) {
    console.error('The profiles did not open:', error);
    showFrontPage('Oops, that did not start. Try again!');
  }
}

/** Arcade: the screen where she sets a match up. `takeAway` clears what was there before. What comes next is in arcade/arcade.ts. */
async function showSetUp(takeAway?: () => void) {
  try {
    const { openArcade } = await import('./arcade/arcade.ts');
    openArcade({
      stage, menu, input, address, quality, change,
      play: (plan) => startMatch('match', true, plan),
      onShown: () => music(true),
      onBack() {
        void showScene();
        void askPeople('who');
      },
    }, takeAway);
  } catch (error) {
    console.error('Arcade did not open:', error);
    change(() => {
      takeAway?.();
      showTitle('Oops, that did not start. Try again!');
    });
  }
}

/** The coach and the lessons, or one of them at once. What comes next is in training/training.ts. */
async function showPractice(lesson?: string | null) {
  playAlone();
  try {
    const { openTraining } = await import('./training/training.ts');
    openTraining({
      stage, menu, input, address, quality, change, onMusic: music,
      playFree: (plan, onExit) => startMatch('practice', false, plan, onExit),
      onHome: () => showTitle(undefined, 'Practice'),
    }, lesson);
  } catch (error) {
    console.error('Practice did not open:', error);
    change(() => showTitle('Oops, that did not start. Try again!'));
  }
}

/** Whether to take whoever is playing away. Keeping them is what is chosen already, and nothing of theirs is deleted: see who.ts. */
function askTakeAway(): void | Promise<void> {
  const gone = profiles.now();
  if (!gone) return showProfiles();
  openAsk(menu, {
    input, question: `Take ${gone.club.name} away?`, words: 'Their stars and stamps go too.',
    yes: { name: `Keep ${gone.club.name}`, icon: 'shirt', onPress: () => void showProfiles() },
    other: { name: 'Take away', icon: 'minus', onPress() {
      profiles.takeAway(gone.id);
      const [next] = profiles.all();
      if (next && !profiles.now()) profiles.play(next.id);
      void showProfiles();
    } },
    onBack: () => void showMyPlayer(),
  });
}

/** The colours, badge and name of a team that is there already, over the title. */
async function changeTeam({ id, club }: Profile) {
  const { openTeamPages } = await import('./profiles/team_pages.ts');
  openTeamPages(menu, {
    input, club, onBack: () => void showMyPlayer(),
    onDone(to) {
      profiles.keepTeam(id, to);
      void showMyPlayer();
    },
  });
}

/** Where whoever is playing dresses their own player up. */
async function showMyPlayer() {
  try {
    const { createMyPlayerScreen } = await import('./my_player/screen.ts');
    let screen: ReturnType<typeof createMyPlayerScreen> | undefined;
    change(async () => {
      menu.replaceChildren();
      music(true);
      const now = profiles.now();
      screen = createMyPlayerScreen({
        stage, menu, input, mute: address.has('mute'),
        ...(now ? { onTeam: () => change(() => {
          screen?.dispose();
          void showScene();
          return changeTeam(now);
        }) } : {}),
        onHome: () => change(() => {
          screen?.dispose();
          void showScene();
          return showProfiles();
        }),
        ...(profiles.all().length > 1 ? { onTakeAway: () => change(() => {
          screen?.dispose();
          void showScene();
          return askTakeAway();
        }) } : {}),
      });
      await screen.ready;
    }, () => screen?.begin());
  } catch (error) {
    console.error('My player did not open:', error);
    change(() => showTitle('Oops, that did not start. Try again!'));
  }
}

/** The tour round the world. What comes after what in it is in campaign/campaign.ts. */
async function showCampaign() {
  // From the title this is all here already.
  const [{ openCampaign }, { startGame }, { createEnding }] = await Promise.all([import('./campaign/campaign.ts'), import('./play.ts'), import('./ending/ending.ts')]);
  openCampaign({
    stage, menu, input, address, quality, change,
    async play(plan: Plan, { onExit, onOver, onStep }) {
      const game = startGame(stage, { input, mode: 'match', plan, onStep, replays: true, onExit: () => onExit(game.stop), onOver: (outcome) => onOver(outcome, game.stop) });
      try {
        await game.ready;
      } catch (error) {
        game.stop();
        throw error;
      }
      input.startFresh();
    },
    async end(outcome: Outcome, own: OwnEnding) {
      const ending = createEnding({ stage, menu, input, outcome, own, quality: quality(), mute: address.has('mute'), onRematch() {}, onArcade() {}, onMusic: () => music(true) });
      return ending;
    },
    music,
    onHome: () => showTitle(),
  });
}

function openTour() {
  playAlone();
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
else if (address.has('my-player')) void showMyPlayer();
else if (address.has('practice')) void showPractice(address.get('practice'));
else if (address.has('play')) void play(address.get('play') === 'practice' ? 'practice' : 'match');
else showTitle();
