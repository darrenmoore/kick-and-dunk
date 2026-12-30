import { cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { GRAPHICS_CARD } from './scripts/graphics-card.mjs';

// Own ports and a throwaway copy of the fixture players, so a test run never touches a running dev
// server or the real content/. Workers load this file too; only the main process may reset the copy.
const contentDir = 'temp/e2e-content';
// Not in temp/, which Vite does not watch: it would never notice a voice that a test has just recorded.
const assetsDir = join(tmpdir(), 'kick-and-dunk-e2e-assets');
const gamesDir = 'temp/e2e-games';
if (process.env.TEST_WORKER_INDEX === undefined) {
  rmSync(gamesDir, { recursive: true, force: true });
  rmSync(contentDir, { recursive: true, force: true });
  cpSync('tests/fixtures/content', contentDir, { recursive: true });
  rmSync(assetsDir, { recursive: true, force: true });
  cpSync('assets', assetsDir, { recursive: true });
}

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  // More browsers than this at once are slower, not faster: they share one graphics card, and tests time out.
  workers: 2,
  timeout: 45_000,
  // Saving and drawing can both take a while on a busy machine.
  expect: { timeout: 15_000 },
  use: {
    baseURL: 'http://localhost:5290',
    viewport: { width: 1280, height: 800 },
    // As if she had been asked already whether she wants to learn the tricks first, or every test would have to answer.
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:5290', localStorage: [{ name: 'kick-and-dunk.training', value: '{"one":{"asked":true}}' }, { name: 'kick-and-dunk.arcade', value: '{"team":"blue"}' }] }] },
    screenshot: 'only-on-failure',
    launchOptions: { args: GRAPHICS_CARD },
  },
  webServer: [
    {
      // Not through npx: that takes several seconds to start anything on this computer.
      command: 'node node_modules/tsx/dist/cli.mjs server/index.ts',
      url: 'http://127.0.0.1:3290/api/health',
      env: { PORT: '3290', CONTENT_DIR: contentDir, ASSETS_DIR: assetsDir, GAMES_DIR: gamesDir },
      reuseExistingServer: false,
    },
    {
      // Vite refuses to run twice for one project unless told that is meant.
      command: 'node node_modules/vite/bin/vite.js --bypass-lock --config tests/e2e/vite.config.ts',
      url: 'http://localhost:5290',
      env: { APP_PORT: '5290', PORT: '3290', ASSETS_DIR: assetsDir },
      reuseExistingServer: false,
    },
  ],
});
