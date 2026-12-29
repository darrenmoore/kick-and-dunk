import type { Audio } from '../../src/presentation/audio/audio.ts';
import type { VolumeName, VolumeStore } from '../../src/presentation/audio/volumes.ts';
import { createControls } from '../shared/controls.ts';
import { el } from '../shared/dom.ts';

const LABELS: Record<VolumeName, string> = { everything: 'Everything', music: 'Music', effects: 'Effects', crowd: 'Crowd' };

/** The volumes for this computer, and a light that moves with the sound. */
export function createMixer(root: HTMLElement, volumes: VolumeStore, audio: Audio) {
  const controls = createControls();
  const names: VolumeName[] = ['everything', 'music', 'effects', 'crowd'];
  const mute = el('button', { type: 'button', className: 'big' });
  mute.addEventListener('click', () => volumes.set({ muted: !volumes.get().muted }));
  controls.onRefresh(() => {
    const { muted } = volumes.get();
    mute.textContent = muted ? 'Muted' : 'Mute';
    mute.ariaPressed = String(muted);
  });
  const light = el('i');
  const meter = el('div', { id: 'meter', role: 'presentation' }, light);
  root.append(meter, ...names.map((name) =>
    el('label', {}, LABELS[name], controls.range(`${LABELS[name]} volume`, { min: 0, max: 1, step: 0.01 },
      () => volumes.get()[name], (value) => volumes.set({ [name]: value })))), mute);
  volumes.onChange(controls.refresh);
  controls.refresh();

  let shown = 0;
  requestAnimationFrame(function draw() {
    shown = Math.max(audio.loudness(), shown * 0.9);
    light.style.setProperty('--loud', shown.toFixed(3));
    requestAnimationFrame(draw);
  });
}
