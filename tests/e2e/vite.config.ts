import { resolve } from 'node:path';
import { mergeConfig } from 'vite';
import usual from '../../vite.config.ts';

/**
 * The page server of the browser tests. It does not watch the project, so somebody who saves a file meanwhile cannot reload a page in the
 * middle of a test. What the tests save themselves is outside the project (ASSETS_DIR) and is still noticed.
 */
export default mergeConfig(usual, {
  server: { watch: { ignored: [`${resolve(import.meta.dirname, '../..').replaceAll('\\', '/')}/**`] } },
});
