import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { atan2, cos, sin } from '../../src/core/trig.ts';

it('agrees with Math, all the way round and beyond', () => {
  for (let angle = -20; angle <= 20; angle += 0.0371) {
    expect(sin(angle)).toBeCloseTo(Math.sin(angle), 12);
    expect(cos(angle)).toBeCloseTo(Math.cos(angle), 12);
    expect(atan2(Math.sin(angle) * 3, Math.cos(angle) * 3)).toBeCloseTo(Math.atan2(Math.sin(angle) * 3, Math.cos(angle) * 3), 12);
  }
  expect([atan2(0, 0), atan2(1, 0), atan2(0, -1)]).toEqual([0, Math.PI / 2, Math.PI]);
});

it('is what the simulation uses, or a match could come out differently in a browser and in Node', () => {
  const folder = 'src/simulation';
  const guilty = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && /Math\.(a?(sin|cos|tan)h?|atan2|exp|log|pow|cbrt)\b/.test(readFileSync(`${folder}/${file}`, 'utf8')));
  expect(guilty).toEqual([]);
});
