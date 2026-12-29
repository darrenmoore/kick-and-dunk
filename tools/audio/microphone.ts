import { RATE } from '../../scripts/sound/level.mjs';

export interface Recording {
  /** Finishes, and gives back everything that was heard. */
  stop(): Promise<Float32Array>;
  /** Throws it away. */
  cancel(): void;
}

/** Starts listening. Throws when there is no microphone or it is not allowed. */
export async function listen(onLoudness: (loudness: number) => void): Promise<Recording> {
  // The browser's clean-up is made for phone calls: it squashes a shout and swallows the start of it.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const context = new AudioContext();
  const meter = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(meter);
  const samples = new Float32Array(meter.fftSize);
  let frame = requestAnimationFrame(function look() {
    meter.getFloatTimeDomainData(samples);
    onLoudness(Math.min(1, samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0)));
    frame = requestAnimationFrame(look);
  });

  const parts: Blob[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.addEventListener('dataavailable', ({ data }) => parts.push(data));
  recorder.start();

  function close() {
    cancelAnimationFrame(frame);
    // Turns off the browser's "this page is listening" light.
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  }

  return {
    async stop() {
      await new Promise((done) => {
        recorder.addEventListener('stop', done, { once: true });
        recorder.stop();
      });
      close();
      const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await new Blob(parts).arrayBuffer());
      const sides = Array.from({ length: sound.numberOfChannels }, (_, c) => sound.getChannelData(c));
      return Float32Array.from({ length: sound.length }, (_, i) => sides.reduce((sum, side) => sum + side[i]!, 0) / sides.length);
    },
    cancel() {
      recorder.stop();
      close();
    },
  };
}
