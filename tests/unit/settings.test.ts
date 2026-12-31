import { afterEach, describe, expect, it, vi } from 'vitest';

/** The settings as the page finds them, with this left in the browser from last time. */
async function settingsWith(saved: string | null, { asksForCalm = false } = {}) {
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: vi.fn() });
  vi.stubGlobal('matchMedia', () => ({ matches: asksForCalm }));
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  return (await import('../../src/game/settings.ts')).settings;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const USUAL = { quality: 'high', shake: 1, effects: 1, calm: false, ballHelp: true, surprises: true, changePlayer: {}, view: 'follow' };

describe('settings', () => {
  it('keeps what makes sense of broken settings and forgets the rest', async () => {
    const settings = await settingsWith('{"quality":"ultra","shake":0.4,"effects":7,"calm":"yes","view":"from space","old":true}');
    expect(settings.get()).toEqual({ ...USUAL, shake: 0.4 });
  });

  it.each(['{"quality":', '[]', 'null', '"high"'])('starts from the usual when %s was saved', async (saved) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await settingsWith(saved)).get()).toEqual(USUAL);
  });

  it('is calm when the computer asks for it, until she chooses', async () => {
    expect((await settingsWith(null, { asksForCalm: true })).get().calm).toBe(true);
    expect((await settingsWith('{"calm":false}', { asksForCalm: true })).get().calm).toBe(false);
  });

  it('remembers only what was chosen, so the rest can follow the usual', async () => {
    const settings = await settingsWith(null);
    settings.set({ shake: 0.5 });
    expect(localStorage.setItem).toHaveBeenCalledWith(expect.any(String), '{"shake":0.5}');
    expect(settings.get()).toEqual({ ...USUAL, shake: 0.5 });
  });

  it('has her view back next time, and the usual one when hers is no longer there', async () => {
    expect((await settingsWith('{"view":"close"}')).get().view).toBe('close');
    expect((await settingsWith('{"view":"toString"}')).get().view).toBe('follow');
  });

  it('tells whoever listens, until they stop', async () => {
    const settings = await settingsWith(null);
    const heard = vi.fn();
    const stop = settings.onChange(heard);
    settings.set({ effects: 0 });
    stop();
    settings.set({ effects: 1 });
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
