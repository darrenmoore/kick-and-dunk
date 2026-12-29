import { describe, expect, it } from 'vitest';
import { RATE } from '../../scripts/sound/level.mjs';
import { findVoice, tidyVoice, wavFile } from '../../tools/audio/voice.ts';

/** Half a second of quiet hum, a shout from 0.5 to 1 second, then one more second of hum. */
const shout = (loudness: number, hum = loudness / 100) =>
  Float32Array.from({ length: RATE * 2 }, (_, i) => {
    const shouting = i >= RATE / 2 && i < RATE;
    return Math.sin((i / RATE) * 2 * Math.PI * 400) * (shouting ? loudness : hum);
  });
const loudest = (samples: Float32Array) => samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);

describe('a recorded voice', () => {
  it('keeps the whole shout and drops the quiet around it', () => {
    const seconds = tidyVoice(shout(0.5))!.length / RATE;
    expect(seconds).toBeGreaterThan(0.5);
    expect(seconds).toBeLessThan(0.75);
  });

  it('starts with the shout in a noisy room, not with the button being clicked, and keeps the K of DUNK', () => {
    const parts = [[0, 0.08, 0.1], [0.9, 1.3, 0.5], [1.58, 1.66, 0.12]] as const;
    let noise = 1;
    const samples = Float32Array.from({ length: RATE * 3 }, (_, i) => {
      noise = (noise * 16807) % 2147483647;
      const [, , loudness] = parts.find(([from, to]) => i >= from * RATE && i < to * RATE) ?? [0, 0, 0];
      return Math.sin((i / RATE) * 2 * Math.PI * 400) * loudness + (noise / 2147483647 - 0.5) * 0.05;
    });

    const { from, to } = findVoice(samples)!;

    expect(from / RATE).toBeGreaterThan(0.8);
    expect(from / RATE).toBeLessThan(0.9);
    expect(to / RATE).toBeGreaterThan(1.66);
    expect(to / RATE).toBeLessThan(1.9);
  });

  it('comes out as loud from a quiet microphone as from a loud one, and never too loud', () => {
    const quiet = loudest(tidyVoice(shout(0.03))!);
    const loud = loudest(tidyVoice(shout(0.95))!);
    expect(quiet).toBeCloseTo(loud, 1);
    expect(loud).toBeLessThan(1);
  });

  it('is nothing at all when nobody said anything', () => {
    expect(tidyVoice(shout(0.001, 0.001))).toBeUndefined();
    expect(tidyVoice(new Float32Array(0))).toBeUndefined();
  });

  it('is saved as a WAV file that says how long it really is', async () => {
    const view = new DataView(await wavFile(new Float32Array([0, 1, -1])).arrayBuffer());
    expect(view.byteLength).toBe(50);
    expect(view.getUint32(24, true)).toBe(RATE);
    expect(view.getUint32(40, true)).toBe(6);
    expect([view.getInt16(44, true), view.getInt16(46, true), view.getInt16(48, true)]).toEqual([0, 32767, -32767]);
  });
});
