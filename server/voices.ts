import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type Response, Router } from 'express';

// The name becomes a file path.
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MOST = 8;

/**
 * Makes the voices of the stadium for /tools/voices/. What the page sends is a file of content/voices/. The maker is loaded at the first
 * voice, because the game needs neither it nor the big packages behind it.
 */
export function voiceRoutes(assetsDir: string): Router {
  const router = Router();
  const dir = join(assetsDir, 'audio');
  const make = async (voice: object, version: number, versions: number) => {
    const { mix, ogg } = await import('../scripts/voice/engine.mjs');
    return ogg(await mix(voice, version, versions));
  };
  const count = (value: unknown) => {
    const number = Number(value);
    return Number.isInteger(number) && number >= 1 && number <= MOST ? number : undefined;
  };
  const refuse = (res: Response, error: unknown) => {
    console.error(error);
    res.status(500).json({ error: 'NO_VOICE' });
  };

  /** One version to listen to. Nothing is saved. */
  router.post('/try/:version/:versions', async (req, res) => {
    const version = count(req.params.version), versions = count(req.params.versions);
    if (!version || !versions || version > versions || typeof req.body !== 'object') return void res.status(400).json({ error: 'BAD_VOICE' });
    try {
      res.type('audio/ogg').send(await make(req.body, version - 1, versions));
    } catch (error) {
      refuse(res, error);
    }
  });

  /** Every version, as assets/audio/say-<name>-<number>.ogg. All are made before the first is written, so a failure changes nothing. */
  router.post('/keep/:name/:versions', async (req, res) => {
    const { name } = req.params, versions = count(req.params.versions);
    if (!NAME.test(name) || !versions || typeof req.body !== 'object') return void res.status(400).json({ error: 'BAD_VOICE' });
    try {
      const files = await Promise.all(Array.from({ length: versions }, (_, i) => make(req.body, i, versions)));
      await mkdir(dir, { recursive: true });
      await Promise.all(files.map((file, i) => writeFile(join(dir, `say-${name}-${i + 1}.ogg`), file)));
      res.status(201).json({ files: files.length });
    } catch (error) {
      refuse(res, error);
    }
  });

  return router;
}
