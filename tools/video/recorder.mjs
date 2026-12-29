// Records the game picture by picture. The page gets a clock and a sound machine of ours, so a video is perfectly smooth however long each
// picture takes to draw, and has exactly the sounds that the game made. Used by make.mjs.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { rm, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from '../../scripts/graphics-card.mjs';
import { CLIPS } from './places.mjs';

export const FPS = 60;
export const [WIDTH, HEIGHT] = [1920, 1080];
const RATE = 48_000;

/** Runs in the page before anything else. */
function takeOver({ rate, longest }) {
  const real = { raf: window.requestAnimationFrame.bind(window), date: Date };
  let now = 1000;
  const start = 1_798_500_000_000;
  let frames = new Map();
  const timers = new Map();
  let ids = 1;
  performance.now = () => now;
  window.Date = class extends real.date {
    constructor(...args) { args.length ? super(...args) : super(start + now); }
    static now() { return Math.round(start + now); }
  };
  window.requestAnimationFrame = (run) => { frames.set(++ids, run); return ids; };
  window.cancelAnimationFrame = (id) => void frames.delete(id);
  window.setTimeout = (run, ms = 0, ...args) => { timers.set(++ids, { at: now + Math.max(0, Number(ms) || 0), run, args }); return ids; };
  window.setInterval = (run, ms = 0, ...args) => { timers.set(++ids, { at: now + ms, run, args, every: Math.max(1, ms) }); return ids; };
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  // A browser nobody sees still feels the real controller, and somebody playing meanwhile would press buttons in the film.
  // `window.pads` is for a film that needs one.
  navigator.getGamepads = () => window.pads ?? [];
  // The same sparks each time.
  let seed = 12345;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };

  const known = new WeakMap();
  function moveAnimations() {
    for (const each of document.getAnimations()) {
      let mine = known.get(each);
      if (!mine) {
        if (each.playState !== 'running') continue;
        mine = { from: now, at: Number(each.currentTime) || 0 };
        // What began since the last picture has run for a moment by the real clock.
        if (mine.at < 60) mine.at = 0;
        known.set(each, mine);
      } else if (mine.done && each.playState === 'running') Object.assign(mine, { from: now, at: 0, done: false });
      if (mine.done) continue;
      each.pause();
      const at = mine.at + (now - mine.from) * each.playbackRate;
      const end = Number(each.effect?.getComputedTiming().endTime ?? Infinity);
      if (at >= end) { mine.done = true; each.finish(); } else each.currentTime = at;
    }
  }

  let sound;
  const Offline = window.OfflineAudioContext;
  window.AudioContext = class extends Offline {
    constructor() {
      super({ numberOfChannels: 2, length: rate * longest, sampleRate: rate });
      sound = { context: this, from: now, going: false, whole: undefined };
    }
    get state() { return 'running'; }
    async resume() {}
    async suspend() {}
  };
  async function moveSound() {
    if (!sound) return;
    const { context } = sound;
    const at = Math.ceil((((now - sound.from) / 1000) * rate) / 128) * 128 / rate;
    if (at <= context.currentTime || at >= longest) return;
    const there = Offline.prototype.suspend.call(context, at);
    if (sound.going) void Offline.prototype.resume.call(context);
    else { sound.going = true; sound.whole = context.startRendering(); }
    await there;
  }

  window.recorder = {
    now: () => now,
    async step(ms) {
      await new Promise(real.raf);
      now += ms;
      for (let i = 0; i < 50; i++) {
        const due = [...timers].filter(([, { at }]) => at <= now).sort(([, a], [, b]) => a.at - b.at)[0];
        if (!due) break;
        const [id, timer] = due;
        if (timer.every) timer.at += timer.every; else timers.delete(id);
        timer.run(...timer.args);
      }
      const these = frames;
      frames = new Map();
      for (const run of these.values()) run(now);
      moveAnimations();
      await moveSound();
    },
    /** From one moment of our clock to another, as a WAV in base64. */
    async sound(fromMs, toMs) {
      if (!sound?.going) return '';
      void Offline.prototype.resume.call(sound.context);
      const whole = await sound.whole;
      const [a, b] = [fromMs, toMs].map((ms) => Math.round(((ms - sound.from) / 1000) * rate));
      const data = new Int16Array((b - a) * 2);
      const [left, right] = [whole.getChannelData(0), whole.getChannelData(1)];
      for (let i = a; i < b; i++) {
        // The game makes its sound machine at the first sound, which may be after the first picture: silence until then.
        data[(i - a) * 2] = Math.max(-1, Math.min(1, left[i] ?? 0)) * 32_767;
        data[(i - a) * 2 + 1] = Math.max(-1, Math.min(1, right[i] ?? 0)) * 32_767;
      }
      const bytes = new Uint8Array(data.buffer);
      let text = '';
      for (let i = 0; i < bytes.length; i += 32_768) text += String.fromCharCode(...bytes.subarray(i, i + 32_768));
      return btoa(text);
    },
  };
}

/**
 * One browser, one clip after another. `act` gets the tools below and does whatever leads up to the part that is wanted; everything between
 * `roll()` calls is not in the video.
 */
export async function record(origin, clips) {
  const browser = await chromium.launch({ args: GRAPHICS_CARD });
  try {
    for (const { name, url, act, transparent = false, longest = 150, keep = {} } of clips) {
      const started = Date.now();
      const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
      const page = await context.newPage();
      const wrong = [];
      page.on('pageerror', (error) => wrong.push(error.message));
      page.on('console', (message) => message.type() === 'error' && !message.location().url.includes('voice-') && wrong.push(message.text()));
      // The family's own voices stay on this computer.
      await page.route(/voice-[^/]*\.wav/, (route) => route.fulfill({ status: 404, body: '' }));
      await page.addInitScript(takeOver, { rate: RATE, longest });
      await page.addInitScript((kept) => { for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, JSON.stringify(value)); }, { 'kick-and-dunk.volumes': { musicOff: true }, ...keep });
      const cdp = await context.newCDPSession(page);
      if (transparent) await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });

      const out = `${CLIPS}/${name}`;
      const video = transparent
        ? ['-c:v', 'qtrle', `${out}.mov`]
        : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `${out}.mp4`];
      const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', transparent ? 'png' : 'mjpeg', '-i', '-',
        ...(transparent ? [] : ['-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709']), ...video], { stdio: ['pipe', 'inherit', 'inherit'] });
      const sounds = [];
      let pictures = 0;
      let nothing;
      const step = (ms = 1000 / FPS) => page.evaluate((each) => window.recorder.step(each), ms);
      const tools = {
        page,
        step,
        /** Moves on without filming. `ms` a step: bigger is quicker, and up to 100 a match plays the same. */
        async run(seconds, ms = 1000 / FPS) { for (let t = 0; t < seconds * 1000; t += ms) await step(ms); },
        async until(what, { ms = 1000 / FPS, most = 60 } = {}) {
          const from = Date.now();
          while (!(await page.evaluate(what))) {
            if (Date.now() - from > most * 1000) throw new Error(`${name}: waited too long for ${what}`);
            await step(ms);
          }
        },
        async roll(seconds, each) {
          const from = await page.evaluate(() => window.recorder.now());
          const count = Math.round(seconds * FPS);
          for (let i = 0; i < count; i++) {
            await each?.(i / FPS);
            await step();
            // Most of an overlay is nothing at all, and nothing always looks the same.
            const isEmpty = transparent && await page.evaluate(() => window.overlay?.isEmpty() ?? false);
            const { data } = isEmpty && nothing ? nothing : await cdp.send('Page.captureScreenshot', transparent ? { format: 'png', optimizeForSpeed: true } : { format: 'jpeg', quality: 97 });
            if (isEmpty) nothing = { data };
            if (!ffmpeg.stdin.write(Buffer.from(data, 'base64'))) await once(ffmpeg.stdin, 'drain');
            pictures++;
          }
          sounds.push([from, await page.evaluate(() => window.recorder.now())]);
        },
        key: async (code, ms = 80) => { await page.keyboard.down(code); await tools.run(ms / 1000); await page.keyboard.up(code); await step(); },
      };
      await page.goto(origin + url);
      try {
        await act(tools);
        ffmpeg.stdin.end();
        await once(ffmpeg, 'close');
        if (!transparent) {
          const raw = Buffer.concat(await Promise.all(sounds.map(async ([a, b]) => Buffer.from(await page.evaluate(([x, y]) => window.recorder.sound(x, y), [a, b]), 'base64'))));
          // A page that made no sound, such as the title before anybody presses anything, is as long as the others and silent.
          await writeFile(`${out}.pcm`, raw.length ? raw : Buffer.alloc(Math.round((pictures / FPS) * RATE) * 4));
          const wav = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', `${out}.pcm`, `${out}.wav`], { stdio: 'inherit' });
          await once(wav, 'close');
          await rm(`${out}.pcm`);
        }
        console.log(`${name}: ${(pictures / FPS).toFixed(1)} s in ${Math.round((Date.now() - started) / 1000)} s${wrong.length ? `, page said: ${[...new Set(wrong)].slice(0, 3).join(' | ')}` : ''}`);
      } catch (error) {
        console.log(`${name} FAILED: ${error.message}`, [...new Set(wrong)].slice(0, 5));
        await page.screenshot({ path: `${out}-failed.jpg`, type: 'jpeg' }).catch(() => {});
        ffmpeg.stdin.end();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
}
