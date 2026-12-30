import { afterAll, beforeAll, vi } from 'vitest';

/** The show paints a few small pictures. Nobody looks at them here, so any pen will do. */
const pen: object = new Proxy({}, {
  get: (_, name) => () => (name === 'getImageData' ? { data: new Uint8ClampedArray(128 * 128 * 4) } : pen),
  set: () => true,
});

/** For a test file that makes a show without a browser. */
export function withoutScreen(): void {
  beforeAll(() => void vi.stubGlobal('HTMLCanvasElement', class {}).stubGlobal('Path2D', class { constructor() { return pen; } }).stubGlobal('document', {
    createElement: () => ({ getContext: () => pen }), documentElement: { dataset: { calm: 'no' } }, fonts: { load: () => Promise.resolve([]) },
  }));
  afterAll(() => void vi.unstubAllGlobals());
}
