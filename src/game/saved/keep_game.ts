import type { Command, MatchEvent, MatchState } from '../../simulation/types.ts';
import type { Character } from '../../content/character.ts';
import type { Recipe } from '../start_match.ts';
import { isOwnTeam, team } from '../../content/lookup.ts';
import { cfg } from '../../content/config.ts';
import { Refused, sendGame } from './client.ts';
import { createRecorder } from './recorder.ts';
import type { Part, Start } from './saved_game.ts';
import { watchSettings } from './settings_kept.ts';

/** A match is kept whole, unless somebody leaves it running for longer than this. Practice has no end, so only the last of it. */
const KEEP_MINUTES = { match: 40, practice: 5 };
/** Seconds between two sendings, and to the first. Less than that was only a look. */
const SEND_EVERY = 10;
const FIRST_AFTER = 3;
/** Without a server there is no hurry to ask again. */
const TRY_AGAIN_MS = 30_000;
/** So that one sending stays small when a lot has been waiting. */
const MOST_PARTS = 30;

export interface KeptGame {
  /** Straight after each step. */
  step(commands: Readonly<Record<string, Command>>, events: readonly MatchEvent[]): void;
  /** Sends what there is so far, such as when she pauses. */
  send(): void;
  /** Its number, once the server has given it one. Without a server that never happens. */
  number: Promise<number>;
  stop(): void;
}

/**
 * Writes down the match that is being played and sends it to the server, which keeps it as a file. It only listens, and
 * nothing that goes wrong here is ever noticed in the game. Not for matches played by a script, unless the address says `keep`.
 */
export function keepGame({ recipe, state, cast, mode, address }: {
  recipe: Recipe; state: MatchState; cast: readonly Character[]; mode: 'match' | 'practice'; address: URLSearchParams;
}): KeptGame | undefined {
  if (navigator.webdriver && !address.has('keep')) return undefined;
  const stepsPerSecond = cfg('game.simulation.stepsPerSecond');
  const settings = watchSettings();
  const id = [...crypto.getRandomValues(new Uint32Array(4))].map((part) => part.toString(36)).join('-').padStart(8, '0');
  const made = [...new Set(cast.map(({ team: of }) => of))].filter(isOwnTeam).map((of) => [of, team(of)] as const);
  const start: Start = {
    at: new Date().toISOString(),
    mode, recipe, cast, stepsPerSecond,
    ...(made.length ? { teams: Object.fromEntries(made) } : {}),
    settings: settings.start,
    keepSteps: KEEP_MINUTES[mode] * 60 * stepsPerSecond,
  };
  const recorder = createRecorder(state, { people: recipe.people, stepsPerSecond });

  let sendAt = state.tick + FIRST_AFTER * stepsPerSecond;
  /** Cut off, but not yet worked out. */
  let cut: (() => Part)[] = [];
  let unsent: Part[] = [];
  let given: number | undefined;
  let busy = false;
  let refused = false;
  let notBefore = 0;
  let tell: (number: number) => void = () => {};
  const number = new Promise<number>((resolve) => void (tell = resolve));

  function workOut(): void {
    unsent.push(...cut.map((pack) => pack()));
    cut = [];
    const first = (unsent.at(-1)?.to ?? 0) - start.keepSteps;
    unsent = unsent.filter(({ to }) => to > first);
  }

  async function sendAll(leaving = false): Promise<void> {
    workOut();
    while (unsent.length && !refused && (leaving || !busy)) {
      const parts = unsent.slice(0, MOST_PARTS);
      busy = true;
      try {
        given = await sendGame({ number: given, id, start, parts }, leaving);
        tell(given);
        unsent = unsent.filter((part) => !parts.includes(part));
      } catch (error) {
        refused = error instanceof Refused;
        notBefore = performance.now() + TRY_AGAIN_MS;
        console.warn('This game could not be kept:', error);
        return;
      } finally {
        busy = false;
      }
      if (leaving) return;
      workOut();
    }
  }

  function send(): void {
    sendAt = state.tick + SEND_EVERY * stepsPerSecond;
    const pack = recorder.cut();
    if (pack) cut.push(pack);
    if (refused || performance.now() < notBefore) return;
    // When the browser has nothing better to do, or it would hold up a picture.
    if ('requestIdleCallback' in window) requestIdleCallback(() => void sendAll(), { timeout: 1000 });
    else setTimeout(() => void sendAll());
  }

  function leave(): void {
    const pack = recorder.cut();
    if (pack) cut.push(pack);
    void sendAll(true);
  }
  window.addEventListener('pagehide', leave);

  return {
    number,
    step(commands, events) {
      if (refused) return;
      try {
        recorder.step(commands, events, settings.changes());
        if (state.tick >= sendAt || events.some(({ type }) => type === 'goal' || type === 'hoop' || type === 'over')) send();
      } catch (error) {
        refused = true;
        console.warn('This game is not kept any further:', error);
      }
    },
    send,
    stop() {
      window.removeEventListener('pagehide', leave);
      notBefore = 0;
      send();
    },
  };
}
