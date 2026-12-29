import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type Response, Router } from 'express';
import { isGameId, isPart, isSavedGame, isStart, type SavedGame, summaryOf, withParts } from '../src/game/saved/saved_game.ts';

/** Exactly what this writes. Nothing else in the folder is ever read or deleted. */
const FILE = /^game-([1-9]\d{0,8})\.json$/;
const NUMBER = /^[1-9]\d{0,8}$/;
const MOST_GAMES = 100;

const codeOf = (error: unknown) => (error instanceof Error && 'code' in error ? error.code : undefined);

/** On Windows a file cannot be replaced while something else is reading it, which is over in a moment. */
async function replace(from: string, to: string): Promise<void> {
  for (let tries = 0; ; tries++) {
    try {
      return await rename(from, to);
    } catch (error) {
      if (tries > 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(String(codeOf(error)))) throw error;
      await new Promise((done) => setTimeout(done, 25 * (tries + 1)));
    }
  }
}

/**
 * Keeps the matches that were played, each as game-<number>.json, and only the last hundred. `POST /` begins one and answers
 * with its number, `POST /<number>` puts more on the end of it.
 */
export function gameRoutes(gamesDir: string): Router {
  const router = Router();
  const fileOf = (number: number) => join(gamesDir, `game-${number}.json`);
  /** By the id that the page made up, so that a page that asks twice gets one number. */
  const begun = new Map<string, number>();

  async function numbers(): Promise<number[]> {
    try {
      const files = await readdir(gamesDir, { withFileTypes: true });
      return files.flatMap((file) => (file.isFile() ? FILE.exec(file.name)?.[1] ?? [] : [])).map(Number).sort((one, two) => one - two);
    } catch (error) {
      if (codeOf(error) === 'ENOENT') return [];
      throw error;
    }
  }

  async function read(number: number): Promise<SavedGame | undefined> {
    try {
      const game: unknown = JSON.parse(await readFile(fileOf(number), 'utf8'));
      return isSavedGame(game) ? game : undefined;
    } catch (error) {
      if (codeOf(error) === 'ENOENT' || error instanceof SyntaxError) return undefined;
      throw error;
    }
  }

  /** Beside it first, so that a file is never half written, whatever happens. */
  async function save(game: SavedGame): Promise<void> {
    const beside = `${fileOf(game.number)}.new`;
    try {
      await writeFile(beside, JSON.stringify(game));
      await replace(beside, fileOf(game.number));
    } catch (error) {
      await rm(beside, { force: true });
      throw error;
    }
  }

  async function begin(game: Omit<SavedGame, 'number'>): Promise<number> {
    await mkdir(gamesDir, { recursive: true });
    const taken = await numbers();
    for (let number = (taken.at(-1) ?? 0) + 1; ; number++) {
      try {
        // Takes the number. It fails if another server has just done the same.
        await writeFile(fileOf(number), '', { flag: 'wx' });
      } catch (error) {
        if (codeOf(error) === 'EEXIST') continue;
        throw error;
      }
      try {
        await save({ ...game, number });
      } catch (error) {
        await rm(fileOf(number), { force: true });
        throw error;
      }
      for (const old of taken.slice(0, Math.max(0, taken.length + 1 - MOST_GAMES))) await rm(fileOf(old), { force: true });
      return number;
    }
  }

  // One after the other, or two that read the same file would each lose what the other one added.
  let last: Promise<unknown> = Promise.resolve();
  function inTurn(res: Response, work: () => Promise<void>): Promise<void> {
    const done = last.then(work).catch((error: unknown) => {
      console.error('A game could not be kept:', error);
      if (!res.headersSent) res.status(500).json({ error: 'NOT_SAVED' });
    });
    last = done;
    return done;
  }

  async function add(res: Response, number: number, id: string, parts: SavedGame['parts']): Promise<void> {
    const game = await read(number);
    if (!game) return void res.status(404).json({ error: 'NOT_FOUND' });
    if (game.id !== id) return void res.status(409).json({ error: 'ANOTHER_GAME' });
    const next = withParts(game, parts);
    if (next.parts.at(-1)?.to !== game.parts.at(-1)?.to) await save(next);
    res.json({ number });
  }

  router.param('number', (_req, res, next, number: string) => {
    if (NUMBER.test(number)) next();
    else res.status(400).json({ error: 'BAD_NUMBER' });
  });

  router.get('/', async (_req, res) => {
    const list = [];
    for (const number of (await numbers()).reverse()) {
      const game = await read(number);
      if (game) list.push(summaryOf(game));
    }
    res.json(list);
  });

  router.get('/:number', async (req, res) => {
    const game = await read(Number(req.params.number));
    if (game) res.json(game);
    else res.status(404).json({ error: 'NOT_FOUND' });
  });

  router.post('/', (req, res) => {
    const { id, start, parts } = Object(req.body) as Record<string, unknown>;
    if (!isGameId(id) || !isStart(start) || !Array.isArray(parts) || !parts.length || !parts.every(isPart)) {
      res.status(400).json({ error: 'BAD_GAME' });
      return undefined;
    }
    return inTurn(res, async () => {
      const known = begun.get(id);
      if (known !== undefined) return add(res, known, id, parts);
      const number = await begin(withParts({ version: 1, number: 0, id, start, parts: [] }, parts));
      begun.set(id, number);
      res.status(201).json({ number });
    });
  });

  router.post('/:number', (req, res) => {
    const { id, parts } = Object(req.body) as Record<string, unknown>;
    if (!isGameId(id) || !Array.isArray(parts) || !parts.every(isPart)) {
      res.status(400).json({ error: 'BAD_GAME' });
      return undefined;
    }
    return inTurn(res, () => add(res, Number(req.params.number), id, parts));
  });

  return router;
}
