import type { Random } from '../../core/random.ts';

/** Of all there are, this share may come next: the ones that were seen longest ago. The rest are still too fresh. */
const READY = 0.4;

/**
 * Picks one that has not been seen for a while. Whatever has never been seen comes first, so with ten of them, ten endings
 * are all different, and after that at least five others come before one is seen again. `seen` has the latest last.
 */
export function longAgo(ids: readonly string[], seen: readonly string[], random: Random): string | undefined {
  const fresh = ids.filter((id) => !seen.includes(id));
  const oldest = ids.filter((id) => seen.includes(id)).sort((one, two) => seen.lastIndexOf(one) - seen.lastIndexOf(two));
  const from = fresh.length ? fresh : oldest.slice(0, Math.ceil(ids.length * READY));
  return from[Math.floor(random() * from.length)];
}

/** How many others come in between before something is said again, for as long as there are others that fit. */
const BETWEEN = 10;
/** What only a match like this one can say is said even so, but never twice running. */
const BETWEEN_FIRST = 2;

/** One thing that could be said. `rare` is higher for what hardly ever happens, and `first` is for the few that go before everything. */
export interface Sayable { id: string; rare: number; first?: boolean }

/**
 * What to say of all that fits. Somebody who wins easily fits the same few every time, so whatever she has not heard for a while
 * comes before anything she has, however rare that is. Only then does the rarest win.
 */
export function pickFresh(fitting: readonly Sayable[], seen: readonly string[], random: Random): string | undefined {
  const notIn = (last: number) => ({ id }: Sayable) => !seen.slice(-last).includes(id);
  const first = fitting.filter((each) => each.first && notIn(BETWEEN_FIRST)(each));
  const fresh = fitting.filter(notIn(BETWEEN));
  const from = first.length ? first : fresh;
  if (from.length) {
    const most = Math.max(...from.map(({ rare }) => rare));
    return longAgo(from.filter(({ rare }) => rare === most).map(({ id }) => id), seen, random);
  }
  // She has heard them all, so the one from longest ago.
  return [...fitting].sort((one, two) => seen.lastIndexOf(one.id) - seen.lastIndexOf(two.id))[0]?.id;
}
