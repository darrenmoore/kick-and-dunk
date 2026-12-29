// Makes every home-made sound in assets/audio/. Change a recipe, run it, refresh the page.
//   node scripts/sound/make.mjs [word]     only the ones with this word in their name
import { fade, level, writeSound } from './files.mjs';
import { createSynth, note } from './synth.mjs';

const METAL = [1, 1.51, 2.34, 3.12, 4.21, 5.43];
const STEEL_DRUM = [1, 2, 3, 4.1];
const BELL = [1, 2.76, 5.4];

const boom = (s, start, gain) => s
  .tone({ start, length: 0.9, hz: (t) => 36 + 130 * Math.exp(-t * 14), gain: gain * 1.4 })
  .hiss({ start, length: 0.7, cutoff: [5000, 180], gain: gain * 0.9 })
  .hiss({ start, length: 0.05, cutoff: 6000, type: 'high', gain: gain * 0.5 });

const recipes = {
  'kick-arcade': [3, (s, n) => s
    .tone({ length: 0.2, hz: (t) => 58 + (150 + n * 14) * Math.exp(-t * 9), gain: 1.3 })
    .tone({ length: 0.07, hz: [900 + n * 60, 300], shape: 'triangle', gain: 0.35 })
    .hiss({ length: 0.035, cutoff: 3800, gain: 0.8 }).drive(1.6), 0.22],
  'bounce-cartoon': [3, (s, n) => s
    .tone({ length: 0.24, hz: (t) => (175 + n * 12) * (1 + 0.9 * Math.exp(-t * 7)), gain: 1 })
    .tone({ length: 0.1, hz: [520, 260], shape: 'triangle', gain: 0.3 })
    .hiss({ length: 0.02, cutoff: 1800, gain: 0.5 }), 0.26],
  'wall-fence': [3, (s) => {
    s.tone({ length: 0.16, hz: [130, 62], gain: 1.1 }).hiss({ length: 0.06, cutoff: 1100, gain: 0.8 });
    for (let i = 0; i < 9; i++) {
      s.strike({ start: 0.01 + s.random() * 0.26 * (i / 9 + 0.2), hz: 1500 + s.random() * 1900, partials: [1, 1.47, 2.1], length: 0.07, gain: 0.13 });
    }
    return s;
  }, 0.42],
  'rim-clang': [2, (s, n) => s
    .strike({ hz: 410 + n * 26, partials: METAL, length: 0.75, gain: 0.7 })
    .tone({ length: 0.12, hz: [170, 90], gain: 0.7 })
    .hiss({ length: 0.03, cutoff: 3500, gain: 0.5 }), 0.8],
  'goal-net': [2, (s, n) => s
    .hiss({ length: 0.5, cutoff: [3600 - n * 400, 700], gain: 1, attack: 0.012, flutter: 24 + n * 4 })
    .tone({ length: 0.14, hz: [120, 70], gain: 0.6 }), 0.55],
  // The whistle lasts as long as effects.firework.riseSeconds, so that the bang comes with the burst.
  'firework-pop': [3, (s, n) => {
    s.tone({ length: 0.34, hz: (t) => 620 * 2 ** (t * (1.1 + n * 0.12)), gain: 0.16, attack: 0.05, hold: 0.6, vibrato: 0.02 })
      .tone({ start: 0.35, length: 0.5, hz: (t) => 52 + (120 + n * 15) * Math.exp(-t * 11), gain: 1.1 })
      .hiss({ start: 0.35, length: 0.32, cutoff: [3200, 350], gain: 0.8 });
    for (let i = 0; i < 16; i++) {
      s.hiss({ start: 0.55 + s.random() * 0.75, length: 0.02, cutoff: 3500 + s.random() * 3000, type: 'band', gain: 0.35 });
    }
    return s;
  }, 1.4],
  'dodge-whoosh': [3, (s, n) => s
    .hiss({ length: 0.24, cutoff: (t) => 500 + (2600 + n * 350) * Math.sin(Math.PI * t), type: 'band', q: 0.5, gain: 1.6, attack: 0.07, hold: 0.45 }), 0.25],
  'flick-up': [2, (s, n) => s
    .tone({ length: 0.34, hz: (t) => 330 * 2 ** (t * (1.7 + n * 0.15)), shape: 'triangle', gain: 0.6, attack: 0.02, hold: 0.5 })
    .hiss({ length: 0.36, cutoff: [700, 6000], type: 'band', gain: 1.2, attack: 0.1, hold: 0.4 }), 0.38],
  'jump-boing': [2, (s, n) => s
    .tone({ length: 0.24, hz: (t) => 210 * 2 ** (t * 1.35 + n * 0.1), shape: 'triangle', gain: 0.9, attack: 0.008, hold: 0.3 }), 0.26],
  // A coconut and not a slap: it must sound as if it did not hurt at all.
  'header-bonk': [3, (s, n) => s
    .strike({ hz: 470 + n * 40, partials: [1, 2.6, 4.1], length: 0.13, gain: 0.9 })
    .tone({ length: 0.13, hz: [340 + n * 25, 150], gain: 1.1 })
    .hiss({ length: 0.02, cutoff: 2600, gain: 0.4 }), 0.18],
  'header-boing': [2, (s, n) => s
    .strike({ hz: 470 + n * 40, partials: [1, 2.6, 4.1], length: 0.12, gain: 0.9 })
    .tone({ length: 0.12, hz: [340, 150], gain: 1 })
    .tone({ start: 0.06, length: 0.36, hz: (t) => (250 + n * 30) * 2 ** (t * 0.9) * (1 + 0.07 * Math.sin(t * 34)), shape: 'triangle', gain: 0.55, attack: 0.01, hold: 0.35 }), 0.44],
  'tackle-slide': [2, (s) => s
    .hiss({ length: 0.3, cutoff: [2600, 700], type: 'band', gain: 1.6, attack: 0.03, flutter: 41 })
    .tone({ start: 0.09, length: 0.17, hz: [170, 58], gain: 1.3 })
    .hiss({ start: 0.09, length: 0.05, cutoff: 2200, gain: 0.8 }), 0.36],
  'combo-bell': [1, (s) => s
    .strike({ hz: note(12), partials: BELL, length: 0.6, gain: 0.8 })
    .strike({ start: 0.07, hz: note(19), partials: BELL, length: 0.6, gain: 0.7 }), 0.7],
  'combo-coin': [1, (s) => s
    .tone({ length: 0.08, hz: note(11), shape: 'square', gain: 0.5, hold: 0.8, cutoff: 5000 })
    .tone({ start: 0.08, length: 0.35, hz: note(16), shape: 'square', gain: 0.5, cutoff: 5000 }), 0.45],
  'combo-steel-drum': [1, (s) => s
    .strike({ hz: note(7), partials: STEEL_DRUM, length: 0.45, gain: 0.8 })
    .strike({ start: 0.08, hz: note(14), partials: STEEL_DRUM, length: 0.55, gain: 0.8 }).room(0.3, 0.7), 0.7],
  'stumble-slide-whistle': [1, (s) => s
    .tone({ length: 0.5, hz: (t) => 950 * 2 ** (-1.7 * t), gain: 0.9, attack: 0.02, hold: 0.8, vibrato: 0.02 })
    .hiss({ length: 0.5, cutoff: [1900, 700], type: 'band', gain: 0.25, attack: 0.02, hold: 0.8 })
    .tone({ start: 0.52, length: 0.14, hz: [150, 65], gain: 1.1 }), 0.68],
  'hype-full': [1, (s) => {
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => s
      .tone({ start: i * 0.055, length: 0.5, hz: note(n), shape: 'saw', voices: 3, gain: 0.35, cutoff: [5500, 900] })
      .strike({ start: i * 0.055, hz: note(n + 12), partials: BELL, length: 0.5, gain: 0.25 }));
    return s.hiss({ length: 0.45, cutoff: [600, 7000], type: 'band', gain: 0.9, attack: 0.35, hold: 0.8 }).room(0.45);
  }, 1.3],
  'charge-rise': [1, (s) => s
    .tone({ hz: (t) => 98 * 2 ** (t * 2.2), shape: 'saw', voices: 5, spread: 0.012, gain: 0.5, attack: 0.25, hold: 0.985, cutoff: [350, 6500] })
    .tone({ hz: (t) => 392 * 2 ** (t * 1.6), gain: 0.3, attack: 0.5, hold: 0.985, vibrato: 0.02 })
    .hiss({ cutoff: [350, 7000], type: 'band', q: 0.5, gain: 0.9, attack: 0.8, hold: 0.985 }), 1.1],
  'rocket-kick': [1, (s) => boom(s, 0, 1)
    .tone({ length: 0.85, hz: [1250, 130], shape: 'saw', voices: 4, spread: 0.02, gain: 0.5, cutoff: [6500, 500] })
    .hiss({ start: 0.03, length: 1.1, cutoff: [6500, 300], type: 'band', q: 0.6, gain: 1.1, attack: 0.05 })
    .drive(1.5).room(0.5, 1.4), 1.7],
  'dunk-slam': [2, (s, n) => s
    .tone({ length: 0.4, hz: (t) => 48 + 150 * Math.exp(-t * 10), gain: 1.4 })
    .hiss({ length: 0.12, cutoff: [4200, 500], gain: 1 })
    .strike({ start: 0.015, hz: 360 + n * 22, partials: METAL, length: 0.6, gain: 0.4 }).drive(1.5).room(0.25), 0.9],
  'mega-dunk': [1, (s) => {
    boom(s, 0, 1.2).strike({ start: 0.01, hz: 290, partials: METAL, length: 1.3, gain: 0.5 });
    [0, 7, 12, 16].forEach((n) => s.tone({ start: 0.05, length: 1.3, hz: note(n - 12), shape: 'saw', voices: 4, gain: 0.22, cutoff: [5000, 400] }));
    return boom(s, 0.17, 0.5).drive(1.5).room(0.6, 1.6);
  }, 2],
  'goal-horn': [1, (s) => {
    [-26, -19, -14, -10].forEach((n) => s.tone({ length: 1.5, hz: note(n), shape: 'saw', voices: 4, spread: 0.007, gain: 0.45, attack: 0.05, hold: 0.9, cutoff: 2300 }));
    return s.drive(1.3).room(0.6, 1.8);
  }, 2.1],
  'goal-party-horn': [1, (s) => {
    [[0, 0.12], [0.17, 0.12], [0.34, 0.12], [0.51, 0.85]].forEach(([start, length]) =>
      [0, 3, 7].forEach((n) => s.tone({ start, length, hz: (t) => note(n - 3) * (1.03 - 0.03 * t), shape: 'saw', voices: 3, spread: 0.01, gain: 0.4, attack: 0.012, hold: 0.8, cutoff: 3600 })));
    return s.drive(1.4).room(0.4, 1.3);
  }, 1.7],
  'hoop-score': [1, (s) => {
    [0, 7, 12, 16].forEach((n, i) => s
      .strike({ start: i * 0.06, hz: note(n + 5), partials: STEEL_DRUM, length: 0.6, gain: 0.6 })
      .tone({ start: i * 0.06, length: 0.4, hz: note(n + 5), shape: 'saw', voices: 3, gain: 0.2, cutoff: [4500, 700] }));
    return s.room(0.4);
  }, 1.1],
  'count-beep': [1, (s) => s
    .tone({ length: 0.2, hz: note(7), shape: 'square', voices: 2, gain: 0.6, hold: 0.6, attack: 0.004, cutoff: 3000 }), 0.22],
  'count-go': [1, (s) => {
    [7, 14, 19].forEach((n) => s.tone({ length: 0.6, hz: note(n), shape: 'square', voices: 2, gain: 0.4, hold: 0.5, attack: 0.004, cutoff: 4200 }));
    return s.room(0.3);
  }, 0.8],
  'win-fanfare': [1, (s) => {
    const chord = (start, length, notes) => notes.forEach((n) => s
      .tone({ start, length, hz: note(n), shape: 'saw', voices: 4, spread: 0.006, gain: 0.35, attack: 0.02, hold: 0.7, cutoff: [5200, 2200] }));
    chord(0, 0.14, [-5, 0, 4]);
    chord(0.17, 0.14, [-5, 0, 4]);
    chord(0.34, 0.14, [-5, 0, 4]);
    chord(0.51, 0.3, [-4, 0, 3, 8]);
    chord(0.85, 0.3, [-2, 2, 5, 10]);
    chord(1.2, 1.5, [0, 4, 7, 12]);
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => s.strike({ start: 1.2 + i * 0.07, hz: note(n + 12), partials: BELL, length: 0.7, gain: 0.25 }));
    return boom(s, 1.2, 0.4).room(0.45, 1.3);
  }, 3.2],
  'lose-trombone': [1, (s) => {
    [[0, 0.32, 2], [0.38, 0.32, 1], [0.76, 0.32, 0], [1.14, 1.0, -1]].forEach(([start, length, n], i) => s
      .tone({ start, length, hz: (t) => note(n - 12) * (i === 3 ? 1 - 0.05 * t : 1), shape: 'saw', voices: 2, spread: 0.004, gain: 0.8, attack: 0.05, hold: 0.7, vibrato: i === 3 ? 0.025 : 0.004, cutoff: (t) => 500 + 1500 * Math.sin(Math.PI * Math.min(1, t * 1.3)) }));
    return s.room(0.25);
  }, 2.3],
  'multiball-pop': [1, (s) => {
    [0, 5, 9, 12, 17].forEach((n, i) => s
      .tone({ start: i * 0.09, length: 0.16, hz: (t) => note(n) * 2 ** (t * 0.9), shape: 'triangle', gain: 0.8, attack: 0.004 })
      .hiss({ start: i * 0.09, length: 0.02, cutoff: 3000, gain: 0.5 }));
    return s.room(0.25);
  }, 0.8],
  // Wind that comes, passes and is gone, as from the window of a car, and the dust that it leaves behind.
  'close-whoosh': [5, (s, n) => {
    const pass = 0.3 + n * 0.035;
    const sweep = (t) => (t < pass ? 500 + (3000 + n * 260) * (t / pass) ** 1.6 : 420 + (3080 + n * 260) * (1 - (t - pass) / (1 - pass)) ** 2.6);
    return s
      .hiss({ length: 0.46, cutoff: sweep, type: 'band', q: 0.45, gain: 1.7, attack: 0.1, hold: 0.35 })
      .tone({ length: 0.36, hz: (t) => 210 - 120 * t + 60 * Math.sin(Math.PI * t), gain: 0.35, attack: 0.09, hold: 0.3 })
      .tone({ start: pass * 0.46, length: 0.16, hz: [120, 52], gain: 0.8 })
      .hiss({ start: pass * 0.46, length: 0.34, cutoff: [1500 - n * 120, 260], gain: 1.3, attack: 0.012 });
  }, 0.62],
  'close-great': [2, (s, n) => {
    s.hiss({ length: 0.5, cutoff: (t) => 400 + 5200 * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 2, type: 'band', q: 0.45, gain: 1.8, attack: 0.1, hold: 0.4 })
      .tone({ start: 0.16, length: 0.5, hz: (t) => 44 + 110 * Math.exp(-t * 12), gain: 1 })
      .hiss({ start: 0.16, length: 0.4, cutoff: [2600, 240], gain: 0.8 });
    [[0, 4, 7, 12, 16], [0, 5, 9, 12, 17]][n].forEach((up, i) => s.strike({ start: 0.17 + i * 0.045, hz: note(up + 12), partials: BELL, length: 0.75, gain: 0.32 }));
    return s.room(0.4, 1.2);
  }, 1.25],
  // A rubber sole on a hard floor.
  'shoe-squeak': [4, (s, n) => {
    const chirp = (start, length, from, to) => s
      .tone({ start, length, hz: (t) => from + (to - from) * Math.sin(t * 1.7) + 70 * Math.sin(t * 60), shape: 'saw', voices: 2, spread: 0.02, gain: 0.5, attack: 0.008, hold: 0.55, cutoff: 5200 })
      .hiss({ start, length, cutoff: 2600, type: 'band', gain: 0.5, attack: 0.01, hold: 0.4 });
    chirp(0, 0.11 + n * 0.012, 1250 + n * 130, 1950 + n * 110);
    if (n % 2) chirp(0.13, 0.06, 1700, 2250);
    return s.hiss({ start: 0.05, length: 0.3, cutoff: [1700, 300], gain: 0.9, attack: 0.02 }).room(0.15, 0.7);
  }, 0.42],
  // Snatched from under somebody's nose.
  yoink: [3, (s, n) => s
    .tone({ length: 0.17, hz: (t) => (260 + n * 30) * 2 ** (1.75 * t ** 1.6), shape: 'triangle', gain: 0.9, attack: 0.006, hold: 0.7, vibrato: 0.015 })
    .tone({ start: 0.165, length: 0.12, hz: [980 + n * 90, 700], gain: 0.4 })
    .hiss({ length: 0.26, cutoff: [600, 4200], type: 'band', gain: 0.8, attack: 0.08, hold: 0.4 }), 0.32],
  'big-shot': [2, (s, n) => boom(s, 0, 0.8)
    .hiss({ length: 0.75, cutoff: [5200 - n * 700, 320], type: 'band', q: 0.5, gain: 1.2, attack: 0.02 })
    .tone({ length: 0.5, hz: [760 + n * 90, 120], shape: 'saw', voices: 3, spread: 0.02, gain: 0.25, cutoff: [4200, 500] })
    .room(0.35, 1.3), 1.15],
};

const word = process.argv[2] ?? '';
Object.entries(recipes).forEach(([name, [variants, recipe, seconds]], r) => {
  if (!name.includes(word)) return;
  for (let n = 0; n < variants; n++) {
    const samples = recipe(createSynth(seconds, r * 10 + n + 1), n).done();
    writeSound(variants > 1 ? `${name}-${n + 1}` : name, level(fade([samples], 0.001, 0.02)));
  }
});
