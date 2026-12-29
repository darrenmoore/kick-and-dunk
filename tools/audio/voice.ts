import { fade, level, RATE } from '../../scripts/sound/level.mjs';

const WINDOW = RATE / 50;
const windows = (seconds: number) => Math.round((seconds * RATE) / WINDOW);

/**
 * Where the shout is. It starts from the loudest moment and spreads outwards, so the click of the button and
 * the hum of the room are left behind. Undefined when there was nothing to hear.
 */
export function findVoice(samples: Float32Array): { from: number; to: number } | undefined {
  const loudness: number[] = [];
  for (let i = 0; i + WINDOW <= samples.length; i += WINDOW) {
    loudness.push(Math.sqrt(samples.subarray(i, i + WINDOW).reduce((sum, x) => sum + x * x, 0) / WINDOW));
  }
  const loudest = Math.max(0, ...loudness);
  if (loudest < 0.004) return undefined;
  const room = [...loudness].sort((a, b) => a - b)[Math.floor(loudness.length / 4)]!;
  const heard = Math.min(loudest * 0.25, Math.max(loudest * 0.05, room * 2));

  /** Goes on past gaps up to this long, such as the one before the K in "DUNK". */
  function spread(step: 1 | -1, gap: number) {
    let edge = loudness.indexOf(loudest);
    for (let i = edge; i >= 0 && i < loudness.length && Math.abs(i - edge) <= gap; i += step) {
      if (loudness[i]! > heard) edge = i;
    }
    return edge;
  }
  return {
    from: Math.max(0, spread(-1, windows(0.2)) - windows(0.04)) * WINDOW,
    to: Math.min(samples.length, (spread(1, windows(0.35)) + windows(0.12)) * WINDOW),
  };
}

/** Just the shout, as loud as every other sound. */
export function tidyVoice(samples: Float32Array): Float32Array | undefined {
  const place = findVoice(samples);
  return place && level(fade([samples.slice(place.from, place.to)], 0.01, 0.1))[0];
}

/** A plain 16-bit WAV file, which every browser can play and nothing has to convert. */
export function wavFile(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const word = (at: number, text: string) => [...text].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
  word(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([view], { type: 'audio/wav' });
}

export function asBuffer(samples: Float32Array): AudioBuffer {
  const buffer = new AudioBuffer({ length: samples.length, sampleRate: RATE });
  buffer.getChannelData(0).set(samples);
  return buffer;
}

/** Saves it on this computer and says which file it became. */
export async function saveVoice(id: string, samples: Float32Array): Promise<string> {
  const response = await fetch(`/api/recordings/voice-${id}`, {
    method: 'POST',
    headers: { 'content-type': 'audio/wav' },
    body: wavFile(samples),
  });
  if (!response.ok) throw new Error(`Saving the recording answered ${response.status}`);
  const { file }: { file?: unknown } = await response.json();
  if (typeof file !== 'string') throw new Error('The server did not say where the recording is');
  return file;
}
