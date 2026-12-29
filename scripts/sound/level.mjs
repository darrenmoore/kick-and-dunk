// Loudness and fades. No files and no ffmpeg in here, because the page that records voices uses it too.
export const RATE = 44100;

/**
 * @param {Float32Array[]} channels
 * @param {number} fadeIn seconds
 * @param {number} fadeOut seconds
 */
export function fade(channels, fadeIn, fadeOut) {
  for (const samples of channels) {
    const ins = Math.min(samples.length, Math.round(fadeIn * RATE));
    const outs = Math.min(samples.length, Math.round(fadeOut * RATE));
    for (let i = 0; i < ins; i++) samples[i] *= i / ins;
    for (let i = 0; i < outs; i++) samples[samples.length - 1 - i] *= (i / outs) ** 1.5;
  }
  return channels;
}

/**
 * Roughly how loud it is to an ear: the loudest tenth of a second, with the deepest bass counted less.
 * @param {Float32Array[]} channels
 */
function loudness(channels) {
  const size = RATE / 10;
  const keep = Math.exp((-2 * Math.PI * 120) / RATE);
  const windows = [];
  for (const samples of channels) {
    let last = 0, high = 0, sum = 0;
    for (let i = 0, w = 0; i < samples.length; i++) {
      high = keep * (high + samples[i] - last);
      last = samples[i];
      sum += high * high;
      if ((i + 1) % size === 0 || i === samples.length - 1) {
        windows[w] = (windows[w] ?? 0) + sum / size / channels.length;
        w++;
        sum = 0;
      }
    }
  }
  return 10 * Math.log10(Math.max(...windows) + 1e-12);
}

/**
 * Every file comes out equally loud, so a volume of 1 in a tool means the same for all of them.
 * @param {Float32Array[]} channels
 */
export function level(channels, target = -14) {
  const gain = 10 ** ((target - loudness(channels)) / 20);
  // Peaks above the knee are rounded off instead of clipped, which would crackle.
  const knee = 0.7, room = 0.25;
  return channels.map((samples) => samples.map((sample) => {
    const x = sample * gain, over = Math.abs(x) - knee;
    return over <= 0 ? x : Math.sign(x) * (knee + room * Math.tanh(over / room));
  }));
}
