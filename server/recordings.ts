import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import express, { Router } from 'express';

// The name becomes a file path. `voice-` keeps a recording from ever landing on one of the game's own sounds.
const NAME = /^voice-[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Saves what is recorded in the sound tool as assets/audio/<name>-<number>.wav, with the first number that is
 * free, and answers with the file it became. Never replaces one that is there.
 */
export function recordingRoutes(assetsDir: string): Router {
  const router = Router();
  const dir = join(assetsDir, 'audio');

  router.post('/:name', express.raw({ type: 'audio/wav', limit: '3mb' }), async (req, res) => {
    const { name } = req.params;
    if (typeof name !== 'string' || !NAME.test(name)) {
      res.status(400).json({ error: 'BAD_NAME' });
      return;
    }
    const wav: unknown = req.body;
    if (!Buffer.isBuffer(wav) || wav.toString('latin1', 0, 4) !== 'RIFF' || wav.toString('latin1', 8, 12) !== 'WAVE') {
      res.status(400).json({ error: 'NOT_A_WAV' });
      return;
    }
    await mkdir(dir, { recursive: true });
    for (let n = 1; ; n++) {
      const file = `${name}-${n}.wav`;
      try {
        await writeFile(join(dir, file), wav, { flag: 'wx' });
        res.status(201).json({ file });
        return;
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
      }
    }
  });

  return router;
}
