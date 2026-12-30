/** What one of two people plays on: the keyboard, one half of it, or a gamepad by its number in the browser. */
export type Seat = 'keyboard' | 'left' | 'right' | number;

/**
 * Presses this close together may be one press of one controller: some programs for controllers make a second one out of the first. In
 * milliseconds.
 */
export const TOGETHER = 120;

/** A seat as it is kept. The number of a gamepad is another one the next day, so it is kept by what it calls itself. */
type KeptSeat = { on: 'keyboard' | 'left' | 'right' } | { on: 'gamepad'; id: string };
/** Where the seats are kept, and what a gamepad calls itself. */
export interface SeatMemory {
  idOf(number: number): string | undefined;
  read(): unknown;
  write(seats: readonly KeptSeat[]): void;
}
const NOTHING: SeatMemory = { idOf: () => undefined, read: () => null, write: () => undefined };

const isKeys = (seat: Seat) => typeof seat !== 'number';
/** Somebody who is the only one at the keyboard has all of it. */
const settled = (joined: readonly Seat[]): Seat[] => (joined.every(isKeys) ? [...joined] : joined.map((seat) => (isKeys(seat) ? 'keyboard' : seat)));

/** Who of two people has what in their hands. Until they have said so, the first has the keyboard and the second a gamepad. */
export function createSeats(now: () => number = () => performance.now(), memory: SeatMemory = NOTHING) {
  const all: Seat[] = ['keyboard', 0];
  /** They have said so, now or the last time. */
  let isChosen = false;
  let connected: readonly number[] = [];
  const wereDown = new Map<number, ReadonlySet<number>>();
  /** While they are being asked: who has answered so far, and each press that has not been thought about yet. */
  let joined: Seat[] | undefined;
  let waiting: { seat: Seat; at: number }[] = [];
  const last = new Map<Seat, number>();

  function pressed(seat: Seat): void {
    last.set(seat, now());
    if (joined && !joined.includes(seat) && !waiting.some((each) => each.seat === seat)) waiting.push({ seat, at: now() });
  }

  /** A press counts once it is clear that nobody who has joined already pressed at the same time. */
  function decide(): void {
    if (!joined) return;
    const [next] = waiting;
    if (!next || now() - next.at < TOGETHER) return;
    const isTwin = joined.some((seat) => typeof seat === 'number' && typeof next.seat === 'number' && Math.abs((last.get(seat) ?? -Infinity) - next.at) < TOGETHER);
    if (isTwin) return void waiting.shift();
    joined.push(next.seat);
    // Whatever was pressed with it is the same controller, and another person can press again. But two halves of a keyboard are two people.
    waiting = waiting.filter((each) => each !== next && isKeys(each.seat) && isKeys(next.seat));
    if (joined.length < all.length) return;
    all.splice(0, all.length, ...settled(joined));
    isChosen = true;
    joined = undefined;
    memory.write(all.map((seat) => (typeof seat === 'number' ? { on: 'gamepad', id: memory.idOf(seat) ?? '' } : { on: seat })));
  }

  /** What was kept, if it is all here and there is no doubt which is which. With two gamepads of the same kind there always is. */
  function found(): Seat[] | undefined {
    const kept = memory.read();
    if (!Array.isArray(kept) || kept.length !== all.length) return undefined;
    const seats = kept.flatMap((each: unknown): Seat[] => {
      if (typeof each !== 'object' || each === null || !('on' in each)) return [];
      if (each.on === 'keyboard' || each.on === 'left' || each.on === 'right') return [each.on];
      const same = 'id' in each && each.id ? connected.filter((number) => memory.idOf(number) === each.id) : [];
      return each.on === 'gamepad' && same.length === 1 ? same : [];
    });
    const keys = seats.filter(isKeys);
    const isPossible = seats.length === all.length && new Set(seats).size === seats.length && (keys.length < 2 ? !keys.some((seat) => seat !== 'keyboard') : !keys.includes('keyboard'));
    return isPossible ? seats : undefined;
  }

  const missing = () => all.findIndex((seat) => typeof seat === 'number' && !connected.includes(seat));

  /** Takes the same as before, if it is still there. Answers whether it did. If not, they have to be asked. */
  function again(): boolean {
    joined = undefined;
    if (isChosen && missing() < 0) return true;
    const seats = found();
    if (!seats) return false;
    all.splice(0, all.length, ...seats);
    return (isChosen = true);
  }
  again();

  return {
    all: all as readonly Seat[],
    get isChosen() { return isChosen; },
    again,
    /** Asks both of them, one after the other, to press something on what they want to play on. */
    ask(): void {
      joined = [];
      waiting = [];
    },
    stopAsking(): void { joined = undefined; },
    /** How many have answered, and with what. Undefined when nobody is being asked, or both have. */
    joined: (): readonly Seat[] | undefined => joined,
    pressed,
    /** Call it as often as gamepads are read. */
    look(numbers: readonly number[], downOn: (number: number) => ReadonlySet<number>): void {
      connected = numbers;
      for (const number of numbers) {
        const down = downOn(number);
        const were = wereDown.get(number);
        // One that has just turned up did so because somebody pressed something on it.
        if ([...down].some((button) => !were?.has(button))) pressed(number);
        wereDown.set(number, down);
      }
      for (const number of wereDown.keys()) if (!numbers.includes(number)) wereDown.delete(number);
      all.forEach((seat, i) => {
        // Plugged in again it may have got another number.
        if (typeof seat !== 'number' || numbers.includes(seat)) return;
        const free = numbers.find((number) => !all.includes(number));
        if (free !== undefined) all[i] = free;
      });
      decide();
    },
    /** Which of the two has no gamepad any more, or -1. */
    missing,
  };
}
export type Seats = ReturnType<typeof createSeats>;

const KEY = 'kick-and-dunk.seats';
/** On this computer, because that is what the keyboard and the gamepads belong to. */
export const seatMemory = (idOf: SeatMemory['idOf']): SeatMemory => ({
  idOf,
  read() {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch (error) {
      console.warn('Who played on what would not load:', error);
      return null;
    }
  },
  write(seats) {
    try {
      localStorage.setItem(KEY, JSON.stringify(seats));
    } catch (error) {
      console.warn('Who plays on what could not be remembered:', error);
    }
  },
});
