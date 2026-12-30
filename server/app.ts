import { join } from 'node:path';
import express from 'express';
import { contentRoutes } from './content.ts';
import { gameRoutes } from './games.ts';
import { progressRoutes } from './progress.ts';
import { recordingRoutes } from './recordings.ts';
import { voiceRoutes } from './voices.ts';

export interface AppOptions {
  contentDir: string;
  /** Where voices recorded in the sound tool are kept. */
  assetsDir: string;
  /** Where the matches that were played are kept. */
  gamesDir: string;
  /** The built game, served by `npm start`. In dev, Vite serves the pages instead. */
  distDir: string;
}

export function createApp({ contentDir, assetsDir, gamesDir, distDir }: AppOptions) {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/content', contentRoutes(contentDir));
  app.use('/api/progress', progressRoutes(join(contentDir, 'progress')));
  app.use('/api/recordings', recordingRoutes(assetsDir));
  app.use('/api/voices', voiceRoutes(assetsDir));
  app.use('/api/games', gameRoutes(gamesDir));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND' });
  });

  app.use(express.static(distDir));
  // For voices recorded since the last build.
  app.use(express.static(assetsDir));
  return app;
}
