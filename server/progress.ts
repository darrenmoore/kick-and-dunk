import { mkdir, readdir, readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { type Response, Router } from 'express';
import { ID, isPerson, type Person } from '../src/game/profiles/person.ts';
import { codeOf, patiently, writeWhole } from './files.ts';

/**
 * Keeps a copy of everybody who plays, each in <id>.json. `GET /` is all of them by id. `PUT /<id>` is refused with 409, and with who is there, unless
 * it is the same person with a higher number.
 */
export function progressRoutes(dir: string): Router {
  const router = Router();
  const fileOf = (id: string) => join(dir, `${id}.json`);

  /** A grown-up may have made a mistake in it, so it gets another name and is never overwritten. */
  async function putAside(id: string): Promise<void> {
    const taken = new Set(await readdir(dir));
    let n = 1;
    while (taken.has(`${id}.broken-${n}.json`)) n++;
    await patiently(() => rename(fileOf(id), join(dir, `${id}.broken-${n}.json`)));
    console.warn(`${id}.json could not be read. It is called ${id}.broken-${n}.json now, in ${dir}`);
  }

  /** Nobody only when there is no file, or one with something else in it. Any other trouble is an error, because then somebody may well be there. */
  async function read(id: string): Promise<Person | undefined> {
    let person: unknown;
    try {
      // Notepad can put a mark in front, which JSON does not know.
      person = JSON.parse((await patiently(() => readFile(fileOf(id), 'utf8'))).replace(/^\uFEFF/, ''));
    } catch (error) {
      if (codeOf(error) === 'ENOENT') return undefined;
      if (!(error instanceof SyntaxError)) throw error;
    }
    if (isPerson(person)) return person;
    await putAside(id);
    return undefined;
  }

  async function ids(): Promise<string[]> {
    try {
      return (await readdir(dir)).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).filter((id) => ID.test(id));
    } catch (error) {
      if (codeOf(error) === 'ENOENT') return [];
      throw error;
    }
  }

  // One after the other, so that nothing comes between looking at a file and writing it.
  let last: Promise<unknown> = Promise.resolve();
  function inTurn(res: Response, work: () => Promise<void>): Promise<void> {
    const done = last.then(work).catch((error: unknown) => {
      console.error('Somebody could not be read or kept:', error);
      if (!res.headersSent) res.status(500).json({ error: 'FAILED' });
    });
    last = done;
    return done;
  }

  router.get('/', (_req, res) => inTurn(res, async () => {
    const people: Record<string, Person> = {};
    for (const id of await ids()) {
      const person = await read(id);
      if (person) people[id] = person;
    }
    res.json(people);
  }));

  router.put('/:id', (req, res) => {
    const { id } = req.params;
    const person: unknown = req.body;
    if (!ID.test(id) || !isPerson(person)) {
      res.status(400).json({ error: ID.test(id) ? 'BAD_PERSON' : 'BAD_ID' });
      return undefined;
    }
    return inTurn(res, async () => {
      const there = await read(id);
      if (there && ((there.born && there.born !== person.born) || there.save >= person.save)) return void res.status(409).json(there);
      await mkdir(dir, { recursive: true });
      await writeWhole(fileOf(id), `${JSON.stringify(person, null, 2)}\n`);
      res.json({ save: person.save });
    });
  });

  return router;
}
