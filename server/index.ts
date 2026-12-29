import { resolve } from 'node:path';
import { createApp } from './app.ts';

const root = resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 3280);
const contentDir = resolve(root, process.env.CONTENT_DIR ?? 'content');
const assetsDir = resolve(root, process.env.ASSETS_DIR ?? 'assets');
const gamesDir = resolve(root, process.env.GAMES_DIR ?? 'temp/games');

// Localhost only: it writes files into this repo.
createApp({ contentDir, assetsDir, gamesDir, distDir: resolve(root, 'dist') }).listen(
  port,
  '127.0.0.1',
  (error) => {
    if (error) throw error;
    console.log(`server on http://127.0.0.1:${port}`);
  },
);
