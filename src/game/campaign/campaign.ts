import type { Country } from '../../content/country.ts';
import { tour } from '../../content/country_files.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { herTeam, keptChoice, withTeam } from '../arcade/choice.ts';
import type { Ending, OwnEnding } from '../ending/ending.ts';
import { type Outcome, sampleOutcome } from '../ending/outcome.ts';
import type { Input } from '../input/input.ts';
import { pressedAgain } from '../menus/pressed_again.ts';
import type { MatchEvent, MatchState } from '../../simulation/types.ts';
import type { Plan } from '../setup.ts';
import { chooseClass } from '../training/class.ts';
import { type KeptLearnt, learnt as keptStars } from '../training/kept.ts';
import { createLessonScreen } from '../training/lesson_screen.ts';
import { afterMatch } from './after.ts';
import { goldToTry, watchForGold } from './gold.ts';
import { createHello } from './hello.ts';
import { createMap } from './map_screen.ts';
import { homeSide, laySkill, planCountry } from './match_plan.ts';
import { type Earned, isSuper, movesOf } from './moves.ts';
import { createProgress, type KeptProgress, placeAfter, progress as kept } from './progress.ts';

export interface CampaignOptions {
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  address: URLSearchParams;
  quality(): Quality;
  /** Sweeps the page away, changes what is there and sweeps it back: `change()` in main.ts. */
  change(behindTheWipe: () => void | Promise<void>, onSeen?: () => void): void;
  /** Puts a match on the page, behind the wipe. `stop` takes it away again, and `onStep` hears all that happens in it. */
  play(plan: Plan, on: {
    onExit(stop: () => void): void;
    onOver(outcome: Outcome, stop: () => void): void;
    onStep(events: readonly MatchEvent[], state: MatchState): void;
  }): Promise<void>;
  /** The page after a match, also behind the wipe. */
  end(outcome: Outcome, own: OwnEnding): Promise<Ending>;
  /** The menu's music goes with what is on the page now, or not. */
  music(on: boolean): void;
  onHome(): void;
}

/** One of these is on the page at a time, and has to go before the next one comes. */
interface Screen { ready: Promise<unknown>; begin(): void; dispose(): void }

/** How the map opens: see `MapOptions`. */
interface MapVisit { fresh?: string; crowned?: boolean; gilded?: string; chosen?: string; passport?: boolean; takeAway?(): void }

/** For looking: as far as she would be if she had won everything before `at`. It is not remembered. */
function pretend(countries: readonly Country[], at: string): KeptProgress {
  const none = { getItem: () => null, setItem: () => {} };
  const made = createProgress(() => none);
  for (const { id } of countries) {
    if (id === at) break;
    made.won(id);
  }
  return made;
}

/**
 * The tour round the world: the map, hello, a match, the stamp, and the map again. Each step says what comes next, and all of them go
 * through the same wipe.
 *
 * The address can say `at=japan`, to look at the tour from there without changing how far she is, and `campaign=hello`, `won`, `gold`, `lost`, `crowned`
 * or `learn` to go straight to that page.
 */
export function openCampaign({ stage, menu, input, address, quality, change, play, end, music, onHome }: CampaignOptions): void {
  const countries = tour();
  const at = address.get('at');
  const looked = countries.find(({ id }) => id === at);
  const progress = looked ? pretend(countries, looked.id) : kept;
  // What she did in Practice is not part of what is only looked at, and nothing is written there.
  const stars: Pick<KeptLearnt, 'now' | 'earned'> = looked ? { now: () => ({ stars: {}, asked: true }), earned() {} } : keptStars;
  const moves = () => movesOf(countries, progress.now(), stars.now().stars);
  const mute = address.has('mute');
  const shared = { stage, menu, input, mute, countries };
  let shown: Screen | undefined;
  /** Puts the difficulty back as it was. */
  let putBack: (() => void) | undefined;

  function clear() {
    shown?.dispose();
    shown = undefined;
    putBack?.();
    putBack = undefined;
  }
  /** `make` runs once whatever was there has gone. */
  function show(make: () => Screen | Promise<Screen>, isMenu: boolean, takeAway?: () => void) {
    change(async () => {
      takeAway?.();
      clear();
      menu.replaceChildren();
      music(isMenu);
      try {
        shown = await make();
        await shown.ready;
      } catch (error) {
        // Whatever is there of it may not stay behind the title.
        clear();
        throw error;
      }
    }, () => shown?.begin());
  }

  const showMap = (options: MapVisit = {}) => show(() => createMap({
    ...shared, quality: quality(), progress: progress.now(), moves: moves(), fresh: options.fresh, crowned: options.crowned, gilded: options.gilded, chosen: options.chosen, passport: options.passport,
    // Not when the address goes to a page of the tour by itself.
    asksTeam: !keptChoice.knowsTeam() && !address.has('campaign') && !address.has('at'),
    onTeam(id) {
      const isOther = id !== herTeam();
      keptChoice.set(withTeam(keptChoice.now(), id));
      if (isOther) showMap(options.chosen === undefined ? {} : { chosen: options.chosen });
    },
    onPlay: showHello,
    onLearn: (earned) => showLesson([earned], { passport: true }),
    onHome: () => change(() => {
      clear();
      onHome();
    }),
    onFlewTo: progress.flewTo,
  }), true, options.takeAway);

  /** The captain teaches each of these, one after the other, until she has done it once. However she leaves, the map comes next, and what she has not done waits in the passport. */
  function showLesson([first, ...rest]: readonly Earned[], after: MapVisit) {
    if (!first) return showMap(after);
    show(() => {
      const { captain, arena } = homeSide(first.country);
      const all = [first, ...rest].map(({ lesson }) => lesson);
      return createLessonScreen(stage, {
        arena, input, mute, people: chooseClass(captain), first: first.lesson, goes: 1, luck: Number(address.get('seed') ?? Date.now() % 100_000),
        hasHype: ({ id }) => [id, ...moves().knows].some(isSuper),
        nextAfter: (id) => all[all.findIndex((each) => each.id === id) + 1],
        kept: {
          now: stars.now,
          earned(id, many) {
            progress.learnt(id);
            stars.earned(id, many);
          },
        },
        goesOn: true,
        onLessons: () => showMap(after),
      });
    }, false);
  }
  const waitingIn = (country: Country) => moves().earned.filter((each) => each.isNew && each.country.id === country.id);

  function showHello(country: Country) {
    const again = pressedAgain();
    let isSkipped = false;
    change(async () => {
      clear();
      menu.replaceChildren();
      music(true);
      try {
        // One picture later, so that a press during the sweep has been heard.
        isSkipped = await Promise.race([again.pressed, new Promise<false>((done) => setTimeout(() => done(false)))]);
        if (!isSkipped) {
          shown = createHello({ ...shared, quality: quality(), country, gold: goldToTry(country, progress.now(), moves().knows), onGo: () => startMatch(country), onBack: () => showMap({ chosen: country.id }) });
          isSkipped = await Promise.race([again.pressed, shown.ready.then(() => false)]);
        }
      } catch (error) {
        clear();
        throw error;
      } finally {
        again.stop();
      }
      // She is in a hurry: straight on to the match, behind the same sweep.
      if (isSkipped) await putMatch(country);
    }, () => isSkipped || shown?.begin());
  }

  /** Straight in, without a look round the arena, because she has just been shown the place. */
  const startMatch = (country: Country) => change(() => putMatch(country));

  async function putMatch(country: Country) {
    clear();
    menu.replaceChildren();
    music(false);
    const plan = planCountry(country, address, moves().knows);
    const gold = watchForGold(country.gold?.rule, { mine: plan.mine, players: plan.cast });
    putBack = laySkill(country);
    await play(plan, {
      onStep: gold.step,
      onExit: (stop) => showMap({ chosen: country.id, takeAway: stop }),
      onOver(outcome, stop) {
        const won = outcome.result.ending === 'won';
        const isNew = won && progress.won(country.id, country.move);
        const isGold = won && gold.done() && progress.goldFor(country.id, country.gold?.move);
        if (!won) progress.notWon(country.id);
        showAfter(country, outcome, { isNew, isGold }, stop);
      },
    }).catch((error: unknown) => {
      clear();
      throw error;
    });
  }

  function showAfter(country: Country, played: Outcome, { isNew, isGold }: { isNew: boolean; isGold: boolean }, takeAway?: () => void) {
    const won = played.result.ending === 'won';
    const waiting = won ? waitingIn(country) : [];
    // With the cup there is no passport on the page after the match, so the gold lands in the one on the map.
    const lands = country.cup && (isNew || isGold);
    const next = placeAfter(countries.map(({ id }) => id), progress.now(), country.id);
    const after: MapVisit = !won ? { chosen: country.id } : { ...(lands ? {} : { chosen: next }), ...(isNew ? { fresh: country.id, crowned: country.cup } : {}), ...(isGold && country.cup ? { gilded: country.id } : {}) };
    show(async () => {
      const { own, outcome } = afterMatch({
        country, countries, outcome: played, isNew, isGold, progress: progress.now(), mute,
        onAgain: () => startMatch(country),
        onMap: () => showMap(after),
        ...(waiting.length ? { onLearn: () => showLesson(waiting, after) } : {}),
      });
      return end(outcome, own);
    }, false, takeAway);
  }

  const page = address.get('campaign');
  const country = looked ?? countries[0];
  if (page === 'hello' && country) showHello(country);
  else if (page === 'crowned' && country?.cup) {
    progress.won(country.id);
    showMap({ fresh: country.id, crowned: true });
  } else if (page === 'learn' && country) {
    progress.won(country.id, country.move);
    showLesson(waitingIn(country), {});
  } else if ((page === 'won' || page === 'gold' || page === 'lost') && country) {
    const isNew = page !== 'lost' && progress.won(country.id, country.move);
    const isGold = page === 'gold' && progress.goldFor(country.id, country.gold?.move);
    showAfter(country, sampleOutcome(planCountry(country, address), page === 'lost' ? page : 'won'), { isNew, isGold });
  } else showMap(looked ? { chosen: looked.id } : {});
}
