import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: [`tools/video/${process.env.SCENE ? 'scenes' : 'moments'}.find.ts`], testTimeout: 600_000 } });
