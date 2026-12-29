import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const root = import.meta.dirname;
const appPort = Number(process.env.APP_PORT ?? 5280);
const serverPort = Number(process.env.PORT ?? 3280);
const toolsDir = resolve(root, 'tools');

// Every tools/<name>/index.html is its own page, served at /tools/<name>/.
const toolPages = existsSync(toolsDir)
  ? readdirSync(toolsDir)
      .map((name) => resolve(toolsDir, name, 'index.html'))
      .filter((page) => existsSync(page))
  : [];

// Saving in a tool must not reload every open page, which would lose whatever else was being edited.
// Do not add content/ to server.watch.ignored for this: pages would then show the old files even after a refresh.
const quietSaves: Plugin = {
  name: 'quiet-saves',
  enforce: 'post',
  hotUpdate({ file, modules }) {
    // Not src/content/, which is code.
    if (!/(?<!\/src)\/content\/(?!config\/)/.test(file)) return undefined;
    // The lists of files are made once, so a refresh would still miss a new file, or show a deleted one.
    for (const module of modules) this.environment.moduleGraph.invalidateModule(module);
    return [];
  },
};

export default defineConfig({
  plugins: [quietSaves],
  // Files in assets/ are served from the site root: assets/audio/kick.ogg is /audio/kick.ogg.
  publicDir: process.env.ASSETS_DIR ?? 'assets',
  server: {
    port: appPort,
    strictPort: true,
    // Folders the game does not use. On Windows a watched folder that is deleted and made again sends events for ever, which
    // kept a whole core busy, and a page written in one of these would reload the game she is playing.
    watch: { ignored: ['temp', 'docs', 'tests', '.agents', '.claude'].map((name) => `${resolve(root, name).replaceAll('\\', '/')}/**`) },
    proxy: { '/api': `http://127.0.0.1:${serverPort}` },
  },
  build: {
    rollupOptions: { input: [resolve(root, 'index.html'), ...toolPages] },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
