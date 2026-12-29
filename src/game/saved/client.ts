import { type GameSummary, isSavedGame, type Part, type SavedGame, type Start } from './saved_game.ts';

/** The server understood, and will not take it. Trying again is no use. */
export class Refused extends Error {}

async function request(path: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch(`/api/games${path}`, options);
  if (response.ok) return response.json();
  const what = `${options?.method ?? 'GET'} /api/games${path} answered ${response.status}`;
  throw response.status >= 400 && response.status < 500 ? new Refused(what) : new Error(what);
}

export const listGames = async () => (await request('')) as GameSummary[];

export async function loadGame(number: number): Promise<SavedGame> {
  const game = await request(`/${number}`);
  if (!isSavedGame(game)) throw new Error(`Game ${number} is not a saved game this page can read`);
  return game;
}

/** Browsers let a page that is being closed send no more than this. */
const MOST_WHILE_LEAVING = 60_000;

/** Sends a new game, or more of one that has a number. Answers with its number. */
export async function sendGame(
  { number, id, start, parts }: { number?: number; id: string; start: Start; parts: readonly Part[] },
  leaving: boolean,
): Promise<number> {
  const body = JSON.stringify(number === undefined ? { id, start, parts } : { id, parts });
  const answer = await request(number === undefined ? '' : `/${number}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    ...(leaving && body.length < MOST_WHILE_LEAVING ? { keepalive: true } : { signal: AbortSignal.timeout(15_000) }),
  });
  const given = typeof answer === 'object' && answer !== null && 'number' in answer ? answer.number : undefined;
  if (typeof given !== 'number') throw new Refused('The server gave no number for this game');
  return given;
}
