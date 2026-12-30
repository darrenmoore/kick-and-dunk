import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Router } from 'express';

const KINDS = new Set(['config', 'characters', 'moves', 'arenas', 'effects', 'audio', 'presets', 'voices']);
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function isMissing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Lets the dev tools list, load and save the JSON files in content/<kind>/<name>.json. */
export function contentRoutes(contentDir: string): Router {
  const router = Router();

  // The kind and name become a file path, so nothing else may get past these two checks.
  router.param('kind', (_req, res, next, kind: string) => {
    if (KINDS.has(kind)) next();
    else res.status(404).json({ error: 'UNKNOWN_KIND' });
  });
  router.param('name', (_req, res, next, name: string) => {
    if (NAME.test(name)) next();
    else res.status(400).json({ error: 'BAD_NAME' });
  });

  router.get('/:kind', async (req, res) => {
    try {
      const files = await readdir(join(contentDir, req.params.kind));
      const names = files.filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5));
      res.json(names.sort());
    } catch (error) {
      if (!isMissing(error)) throw error;
      res.json([]);
    }
  });

  router.get('/:kind/:name', async (req, res) => {
    try {
      const file = join(contentDir, req.params.kind, `${req.params.name}.json`);
      res.type('json').send(await readFile(file, 'utf8'));
    } catch (error) {
      if (!isMissing(error)) throw error;
      res.status(404).json({ error: 'NOT_FOUND' });
    }
  });

  router.put('/:kind/:name', async (req, res) => {
    if (typeof req.body !== 'object' || req.body === null || Array.isArray(req.body)) {
      res.status(400).json({ error: 'BAD_BODY' });
      return;
    }
    const dir = join(contentDir, req.params.kind);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${req.params.name}.json`), `${JSON.stringify(req.body, null, 2)}\n`);
    res.status(204).end();
  });

  return router;
}
