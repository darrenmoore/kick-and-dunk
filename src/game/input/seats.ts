/** What one of two people plays on: the keyboard, or a gamepad by its number in the browser. */
export type Seat = 'keyboard' | number;

/**
 * Presses this close together may be one press of one controller: some programs for controllers make a second one out of the first. In
 * milliseconds.
 */
const TOGETHER = 120;

/** Who of two people has what in their hands. Until they have said so, the first has the keyboard and the second a gamepad. */
export function createSeats(now: () => number = () => performance.now()) {
  const all: [Seat, Seat] = ['keyboard', 0];
  /** They have said so, since the page was opened. */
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
    // Whatever was pressed with it is the same controller, and another person can press again.
    waiting = [];
    const [first, second] = joined;
    if (first === undefined || second === undefined) return;
    [all[0], all[1]] = [first, second];
    isChosen = true;
    joined = undefined;
  }

  return {
    all: all as readonly Seat[],
    get isChosen() { return isChosen; },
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
        if (seat === 'keyboard' || numbers.includes(seat)) return;
        const free = numbers.find((number) => !all.includes(number));
        if (free !== undefined) all[i] = free;
      });
      decide();
    },
    /** Which of the two has no gamepad any more, or -1. */
    missing: (): number => all.findIndex((seat) => seat !== 'keyboard' && !connected.includes(seat)),
  };
}
export type Seats = ReturnType<typeof createSeats>;
