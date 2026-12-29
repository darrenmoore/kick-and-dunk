import type { Audio } from '../../src/presentation/audio/audio.ts';
import { group } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';
import { listen, type Recording } from './microphone.ts';
import { asBuffer, tidyVoice } from './voice.ts';

const LONGEST_SECONDS = 5;

function whyNot(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') return 'The microphone is switched off for this page. Click the picture next to the address at the top to switch it on.';
  if (name === 'NotFoundError') return 'There is no microphone. Plug one in, then try again.';
  return 'The microphone did not work. Try again.';
}

/** Record, hear it back, then keep it or have another go. Nothing is saved until Keep it. */
export function createRecordBox(audio: Audio, keep: (voice: Float32Array) => Promise<void>) {
  const box = el('div', { className: 'record' });
  let recording: Recording | undefined;
  let timer = 0;
  /** Goes up whenever what was going on no longer matters, such as when another sound is picked. */
  let turn = 0;

  function button(text: string, className: string, onClick: () => void) {
    const made = el('button', { type: 'button', className: `big ${className}` }, text);
    made.addEventListener('click', onClick);
    return made;
  }
  function show(message: string, ...rest: HTMLElement[]) {
    box.replaceChildren(...rest, ...(message ? [el('p', { role: 'status' }, message)] : []));
  }
  const ready = (message = '') => show(message, button('● Record', 'red', start));

  function reset() {
    turn++;
    clearTimeout(timer);
    recording?.cancel();
    recording = undefined;
    audio.setPaused(false);
    ready();
  }

  async function start() {
    const mine = ++turn;
    show('Is it OK to use the microphone? Say yes at the top.');
    // Or the music would be on the recording as well.
    audio.setPaused(true);
    const light = el('i');
    try {
      const started = await listen((loudness) => light.style.setProperty('--loud', loudness.toFixed(3)));
      if (mine !== turn) return started.cancel();
      recording = started;
    } catch (error) {
      if (mine !== turn) return;
      console.warn('No microphone:', error);
      audio.setPaused(false);
      ready(whyNot(error));
      return;
    }
    const done = button('■ Done', 'red listening', finish);
    show('Now! Nice and loud!', done, el('div', { className: 'meter' }, light));
    done.focus();
    timer = window.setTimeout(finish, LONGEST_SECONDS * 1000);
  }

  async function finish() {
    const mine = turn;
    const current = recording;
    recording = undefined;
    clearTimeout(timer);
    if (!current) return;
    let voice: Float32Array | undefined;
    try {
      voice = tidyVoice(await current.stop());
    } catch (error) {
      console.warn('The recording would not open:', error);
    }
    if (mine !== turn) return;
    audio.setPaused(false);
    if (voice) check(voice);
    else ready('I did not hear anything. Go closer and try again.');
  }

  function check(voice: Float32Array, message = 'What do you think?') {
    const buffer = asBuffer(voice);
    if (message === 'What do you think?') audio.playOnce(buffer);
    show(message,
      button('▶ Hear it', '', () => audio.playOnce(buffer)),
      button('Keep it!', 'green', async () => {
        const mine = turn;
        show('Saving…');
        try {
          await keep(voice);
          if (mine === turn) ready('Got it! Do a few more, and the game mixes them up.');
        } catch (error) {
          console.warn(error);
          if (mine === turn) check(voice, 'That did not save, but it is still here. Try again in a moment.');
        }
      }),
      button('Try again', '', start));
  }

  ready();
  return { element: group('Record your own', 'recorder', box), reset };
}
