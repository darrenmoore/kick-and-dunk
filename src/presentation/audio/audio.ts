import { cfg } from '../../content/config.ts';
import { CHANNELS, type Channel, type Sound, soundUrl } from '../../content/sound.ts';
import { onAnyPress } from './presses.ts';
import { pickFile, playbackRate } from './variation.ts';
import type { VolumeStore } from './volumes.ts';

export interface PlayOptions {
  /** How far into a combo, from 0. Sounds that climb go up with it. */
  step?: number;
  /** From 0 to 1: a gentle pass or a full-power shot. */
  strength?: number;
  /** Where it is heard, from -1 on the left to 1 on the right. Only for effects: music and the crowd are all round. */
  pan?: number;
  /** Starts a loop this many seconds before it goes round, to hear the join. */
  beforeEnd?: number;
  /** Without what its file brings along, such as our own shout: for something that the others did. */
  alone?: true;
}

interface Voice { sound: Sound; file: string; source: AudioBufferSourceNode; gain: GainNode }

/**
 * Plays the sounds in content/audio/. It only listens: the game says what happened, and nothing here can
 * change a match. A sound that is missing or broken is a warning and silence, never an error.
 */
export function createAudio(sounds: readonly Sound[], volumes: VolumeStore) {
  const context = new AudioContext({ latencyHint: 'interactive' });
  const known = new Map(sounds.map((sound) => [sound.id, sound]));
  const buffers = new Map<string, Promise<AudioBuffer | undefined>>();
  const lastFile = new Map<string, string>();
  const lastTime = new Map<string, number>();
  const warned = new Set<string>();
  /** Loops that should be going, so one that is stopped while it loads never starts. */
  const wanted = new Map<string, string>();
  /** How loud a loop is next to what its file says, where somebody has said so. */
  const loudnesses = new Map<string, number>();
  let voices: Voice[] = [];
  let duckedUntil = 0;
  let hurry = false;
  let paused = false;

  // music → duck → muffle ┐
  // effects ──────────────┼→ channel volume → everything → limiter → speakers
  // crowd ────────────────┘
  const speakers = context.createAnalyser();
  const limiter = new DynamicsCompressorNode(context, { threshold: -8, knee: 6, ratio: 20, attack: 0.002, release: 0.2 });
  const everything = context.createGain();
  // A browser's limiter also turns everything up a little afterwards, so leave some room at the top.
  const headroom = new GainNode(context, { gain: 0.9 });
  everything.connect(limiter).connect(headroom).connect(speakers).connect(context.destination);
  const channel = (name: Channel) => [name, new GainNode(context)] as const;
  const channels = new Map(CHANNELS.map(channel));
  for (const gain of channels.values()) gain.connect(everything);
  const duck = new GainNode(context);
  const muffle = new BiquadFilterNode(context, { type: 'lowpass', frequency: cfg('audio.hype.fullHz'), Q: 0.5 });
  duck.connect(muffle).connect(channels.get('music')!);
  const samples = new Float32Array(speakers.fftSize);

  /** Moves smoothly, because a jump in volume is heard as a click. */
  const glide = (param: AudioParam, value: number, seconds: number, from = context.currentTime) =>
    param.setTargetAtTime(value, from, seconds / 3);

  function applyVolumes(seconds = 0.1) {
    const volume = volumes.get();
    // Squared, because ears hear half the power as much more than half the sound.
    glide(everything.gain, volume.muted ? 0 : volume.everything ** 2, seconds);
    for (const [name, gain] of channels) glide(gain.gain, name === 'music' && volume.musicOff ? 0 : volume[name] ** 2, seconds);
  }

  function warnOnce(about: string, ...details: unknown[]) {
    if (warned.has(about)) return;
    warned.add(about);
    console.warn(about, ...details);
  }

  function load(file: string) {
    const loading = buffers.get(file) ?? fetch(soundUrl(file))
      .then(async (response) => {
        if (!response.ok) throw new Error(`answered ${response.status}`);
        return await context.decodeAudioData(await response.arrayBuffer());
      })
      .catch((error: unknown) => {
        warnOnce(`No sound from ${soundUrl(file)}:`, error);
        return undefined;
      });
    buffers.set(file, loading);
    return loading;
  }

  function end(voice: Voice, seconds: number) {
    voices = voices.filter((each) => each !== voice);
    glide(voice.gain.gain, 0, seconds);
    voice.source.stop(context.currentTime + seconds * 2);
  }

  const isMusic = (sound: Sound) => sound.channel === 'music' && sound.loop;
  const rateOf = (sound: Sound, step = 0) =>
    playbackRate(sound, step, Math.random()) * (hurry && isMusic(sound) ? cfg('audio.hurrySpeed') : 1);

  function begin(sound: Sound, file: string, buffer: AudioBuffer, { step = 0, strength = 1, pan, beforeEnd }: PlayOptions) {
    const gain = new GainNode(context, { gain: 0 });
    const source = new AudioBufferSourceNode(context, { buffer, loop: sound.loop, playbackRate: rateOf(sound, step) });
    const voice: Voice = { sound, file, source, gain };
    const loudness = sound.volume * (sound.loop ? loudnesses.get(sound.id) ?? 1 : 0.35 + 0.65 * Math.min(1, Math.max(0, strength)));
    if (sound.loop) glide(gain.gain, loudness, cfg('audio.fadeSeconds'));
    else gain.gain.value = loudness;
    const out = sound.channel === 'music' ? duck : channels.get(sound.channel)!;
    source.connect(gain);
    if (pan === undefined || sound.channel !== 'effects') gain.connect(out);
    else {
      // The browser shares a mono sound out over both sides, which makes it quieter than one that is not panned at all.
      if (buffer.numberOfChannels === 1) gain.gain.value *= Math.SQRT2;
      gain.connect(new StereoPannerNode(context, { pan })).connect(out);
    }
    source.onended = () => {
      voices = voices.filter((each) => each !== voice);
      gain.disconnect();
    };
    const same = voices.filter((each) => each.sound.id === sound.id);
    if (same.length >= sound.most) end(same[0]!, 0.03);
    voices.push(voice);
    source.start(context.currentTime + sound.wait, beforeEnd === undefined ? 0 : Math.max(0, buffer.duration - beforeEnd));

    if (sound.duck > 0) {
      duckedUntil = Math.max(duckedUntil, context.currentTime + sound.wait + sound.duck);
      duck.gain.cancelScheduledValues(context.currentTime);
      glide(duck.gain, cfg('audio.duck.level'), 0.05, context.currentTime + sound.wait);
      glide(duck.gain, 1, cfg('audio.duck.backSeconds'), duckedUntil);
    }
  }

  async function start(sound: Sound, options: PlayOptions) {
    const files = sound.takes[sound.take]!.files;
    if (!files.length) return;
    if (sound.loop) {
      const playing = wanted.get(sound.id);
      if (playing && files.includes(playing)) return;
      const last = lastFile.get(sound.id);
      const file = pickFile(files, last, Math.random());
      lastFile.set(sound.id, file);
      // A decoded track takes tens of megabytes, so only the newest one is kept.
      if (last && last !== file) buffers.delete(last);
      stop(sound.id);
      if (isMusic(sound)) for (const id of wanted.keys()) if (isMusic(known.get(id)!)) stop(id);
      wanted.set(sound.id, file);
      const buffer = await load(file);
      if (buffer && wanted.get(sound.id) === file) begin(known.get(sound.id) ?? sound, file, buffer, options);
      return;
    }
    // Browsers keep quiet until the first click or key. Anything played before that, or in a pause, would all go off at once.
    if (paused || (context.state !== 'running' && !navigator.userActivation.hasBeenActive)) return;
    const now = context.currentTime;
    if (now - (lastTime.get(sound.id) ?? -Infinity) < sound.gap) return;
    lastTime.set(sound.id, now);
    const file = pickFile(files, lastFile.get(sound.id), Math.random());
    lastFile.set(sound.id, file);
    const buffer = await load(file);
    if (buffer && !paused) begin(sound, file, buffer, options);
  }

  function stop(id: string) {
    wanted.delete(id);
    for (const voice of voices.filter(({ sound }) => sound.id === id)) end(voice, cfg('audio.fadeSeconds'));
  }

  /** A browser that does not count a gamepad as a press keeps this waiting, quietly, until there is a click or a key. */
  const wake = () => {
    if (!paused && !document.hidden && context.state === 'suspended') void context.resume();
  };
  onAnyPress(wake);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void context.suspend();
    else if (navigator.userActivation.hasBeenActive) wake();
  });
  volumes.onChange(applyVolumes);
  applyVolumes(0.001);

  return {
    /** Something happened. Loops keep going until `stop`; new music takes over from the old. */
    play(id: string, options: PlayOptions = {}) {
      const sound = known.get(id);
      if (!sound) return warnOnce(`There is no sound called "${id}"`);
      for (const each of [sound, ...(options.alone ? [] : sound.also).map((other) => known.get(other))]) if (each) void start(each, options);
    },
    stop,
    isPlaying: (id: string) => wanted.has(id) || voices.some(({ sound }) => sound.id === id),

    /** From 0 to 1. The music is muffled while there is no Hype and opens right up when it is full. */
    setHype(hype: number) {
      const { calmHz, fullHz, moveSeconds } = cfg('audio.hype');
      glide(muffle.frequency, calmHz * (fullHz / calmHz) ** Math.min(1, Math.max(0, hype)), moveSeconds);
    },
    /** Makes something that goes round louder or softer, playing or not. 1 is as loud as its file says, 0 is silent. */
    setLoudness(id: string, share: number) {
      // In steps too small to hear, because it is asked for every picture.
      const loudness = Math.round(share * 50) / 50;
      if (loudnesses.get(id) === loudness) return;
      loudnesses.set(id, loudness);
      for (const { sound, gain } of voices) if (sound.id === id && sound.loop) glide(gain.gain, sound.volume * loudness, cfg('audio.hype.moveSeconds'));
    },
    /** The last seconds of a match: the music speeds up. */
    setHurry(on: boolean) {
      hurry = on;
      for (const { sound, source } of voices) if (isMusic(sound)) glide(source.playbackRate, rateOf(sound), 0.6);
    },

    /** Gets every chosen file ready, so the first kick is not late. Not a choice of tracks: only one of them will be heard. */
    preload: () => Promise.all([...known.values()].flatMap(({ takes, take, loop }) => {
      const { files } = takes[take]!;
      return loop && files.length > 1 ? [] : files.map(load);
    })),

    /** Uses new settings for a sound at once, even while it is playing. */
    update(sound: Sound) {
      const wasLooping = wanted.has(sound.id);
      known.set(sound.id, sound);
      if (wasLooping && (!sound.loop || !sound.takes[sound.take]!.files.includes(wanted.get(sound.id)!))) {
        stop(sound.id);
        if (sound.loop) void start(sound, {});
        return;
      }
      for (const voice of voices) {
        if (voice.sound.id !== sound.id || !sound.loop) continue;
        voice.sound = sound;
        glide(voice.gain.gain, sound.volume * (loudnesses.get(sound.id) ?? 1), 0.1);
        glide(voice.source.playbackRate, rateOf(sound), 0.1);
      }
    },

    /** Silence for everything, music too, until it is switched back. It all carries on from the same place. */
    setPaused(on: boolean) {
      if (on === paused) return;
      paused = on;
      if (on) void context.suspend();
      else wake();
    },
    /** A recording that was only just made, so there is no need to wait for its file. */
    addRecording(file: string, buffer: AudioBuffer) {
      buffers.set(file, Promise.resolve(buffer));
    },
    /** Plays something that is not a sound in the game yet. */
    playOnce(buffer: AudioBuffer) {
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(channels.get('effects')!);
      source.start();
    },

    /** How loud it is this moment, from 0 to 1. */
    loudness() {
      speakers.getFloatTimeDomainData(samples);
      return Math.min(1, samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0));
    },
  };
}
export type Audio = ReturnType<typeof createAudio>;
