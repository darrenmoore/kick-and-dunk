import './lettering.css';

const FONT = 'Exo 2';
/** From the middle of an outline outwards, in shares of the letters' size. */
const EDGE = 0.44, BACKING = 0.37, RIM = 0.17, LIP = 0.055, GLOW = 0.2;
/** Room round all the words for the edge and its glow, and round one letter for its slant and rim. */
const AROUND = 0.5, BESIDE = 0.2;
const LINE_HEIGHT = 0.88;

const TONES = {
  ice: { rim: '#1766e8', light: '#ffffff', face: [[0.2, '#ffffff'], [0.56, '#d9f3ff'], [0.57, '#9bdcff']] },
  gold: { rim: '#ff3b12', light: '#fff6b0', face: [[0, '#fff04d'], [0.25, '#fff04d'], [0.55, '#ffd91f'], [0.56, '#ffa514']] },
  rose: { rim: '#a3123a', light: '#ffffff', face: [[0.2, '#ffffff'], [0.56, '#ffe3e3'], [0.57, '#ffb3b3']] },
  /** In the colour of the neon: how much of it, from 0 to 100. */
  own: { rim: undefined, light: '#ffffff', face: [[0.2, 22], [0.56, 48], [0.57, 80]] },
} as const;
export type Tone = keyof typeof TONES;

export interface Line {
  text: string;
  tone: Tone;
  /** A share of the usual size. */
  size?: number;
  /** Empty room on its left, in em, or on its right if less than 0. */
  indent?: number;
}

interface Options {
  /** The neon round the outside. */
  edge: string;
  backing?: string;
  /** How big to paint them. As big as they will be seen on a big screen: much bigger looks jagged when shrunk. */
  pixelsPerEm?: number;
}

type Letter = Line & { character: string; tone: Tone; size: number; x: number; baseline: number; width: number };

/** Sets a picture's place and size in em, and gives a pen that draws in em, with 0,0 where the words begin. */
function sheet(canvas: HTMLCanvasElement, pixelsPerEm: number, x: number, y: number, width: number, height: number) {
  canvas.width = Math.ceil(width * pixelsPerEm);
  canvas.height = Math.ceil(height * pixelsPerEm);
  Object.assign(canvas.style, { left: `${x}em`, top: `${y}em`, width: `${width}em`, height: `${height}em` });
  // Painted by the processor and handed over once. On the graphics card, the first outlines and glows can hold up the
  // whole game while it works out how to draw them.
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('This browser cannot draw the big letters');
  // The text itself is drawn at its real size, because a browser rounds off very small letters.
  pen.translate(-x * pixelsPerEm, -y * pixelsPerEm);
  pen.lineJoin = 'miter';
  pen.miterLimit = 3;
  return pen;
}

function paintLetters(lines: readonly Line[], { edge, backing, pixelsPerEm }: Required<Options>) {
  const canvas = (className: string) => {
    const made = document.createElement('canvas');
    made.className = className;
    return made;
  };
  const back = canvas('back');
  const count = lines.reduce((sum, { text }) => sum + text.length, 0);
  const faces = Array.from({ length: count }, () => canvas('face'));
  const shines = Array.from({ length: count }, () => canvas('shine'));
  const drawn = { back, faces, shines, width: 0, height: 0, late: undefined as Promise<void> | undefined, moves: [] as Animation[] };

  const fontOf = (size: number) => `italic 900 ${size * pixelsPerEm}px '${FONT}', 'Trebuchet MS', sans-serif`;

  function place(pen: CanvasRenderingContext2D): { letters: Letter[]; width: number; height: number } {
    const measured = lines.map((line) => {
      const { text, size = 1 } = line;
      pen.font = fontOf(size);
      return { ...line, size, widths: Array.from(text.toUpperCase(), (character) => ({ character, width: pen.measureText(character).width / pixelsPerEm })) };
    });
    const widthOf = ({ widths }: (typeof measured)[number]) => widths.reduce((sum, { width }) => sum + width, 0);
    const width = Math.max(...measured.map((line) => widthOf(line) + Math.abs(line.indent ?? 0)));
    let top = 0;
    const letters: Letter[] = [];
    for (const line of measured) {
      const { size, indent = 0, widths } = line;
      let x = (width - widthOf(line)) / 2 + indent / 2;
      for (const { character, width: own } of widths) {
        // Capitals only, so the middle of the line is the middle of a capital.
        letters.push({ ...line, character, size, x, baseline: top + size * (LINE_HEIGHT / 2 + 0.35), width: own });
        x += own;
      }
      top += size * LINE_HEIGHT;
    }
    return { letters, width, height: top };
  }

  function paint() {
    const { letters, width, height } = place(sheet(back, pixelsPerEm, 0, 0, 1, 1));
    Object.assign(drawn, { width, height });

    const draw = (pen: CanvasRenderingContext2D, { character, size, x, baseline }: Letter, outline: number) => {
      pen.font = fontOf(size);
      pen.lineWidth = outline * size * pixelsPerEm;
      const at = [x * pixelsPerEm, baseline * pixelsPerEm] as const;
      if (outline) pen.strokeText(character, ...at);
      pen.fillText(character, ...at);
    };

    // Everything behind goes in one picture, or the backing of one letter would cover the face of the last.
    const behind = sheet(back, pixelsPerEm, -AROUND, -AROUND, width + AROUND * 2, height + AROUND * 2);
    behind.strokeStyle = behind.fillStyle = `color-mix(in srgb, ${edge} 55%, #fff)`;
    behind.shadowColor = edge;
    behind.shadowBlur = GLOW * pixelsPerEm;
    for (const letter of letters) draw(behind, letter, EDGE);
    behind.shadowBlur = 0;
    behind.strokeStyle = behind.fillStyle = backing;
    for (const letter of letters) draw(behind, letter, BACKING);

    letters.forEach((letter, i) => {
      const { tone, size, x, baseline, width: own } = letter;
      const box = [x - BESIDE, baseline - 0.92 * size, own + BESIDE * 2, 1.12 * size] as const;
      const { rim, light, face } = TONES[tone];
      const [front, shine] = [faces[i], shines[i]];
      if (!front || !shine) return;
      const pen = sheet(front, pixelsPerEm, ...box);
      pen.strokeStyle = pen.fillStyle = rim ?? `color-mix(in srgb, ${edge} 80%, #000)`;
      draw(pen, letter, RIM);
      // A pale lip, under the face and not round it, or the seams inside each letter would show.
      pen.strokeStyle = pen.fillStyle = light;
      draw(pen, letter, LIP);
      const [middle, high] = [(x + own / 2) * pixelsPerEm, size * pixelsPerEm];
      const gradient = pen.createLinearGradient(middle - 0.09 * high, baseline * pixelsPerEm - 0.87 * high, middle + 0.09 * high, baseline * pixelsPerEm + 0.17 * high);
      for (const [at, color] of face) gradient.addColorStop(at, typeof color === 'number' ? `color-mix(in srgb, ${edge} ${color}%, #fff)` : color);
      pen.fillStyle = gradient;
      draw(pen, letter, 0);

      const white = sheet(shine, pixelsPerEm, ...box);
      white.fillStyle = '#fff';
      draw(white, letter, 0);
    });
    // The browser only notes down what to draw, and does it when the picture is first seen. Reading a dot back makes it draw now.
    for (const each of [back, ...faces, ...shines]) each.getContext('2d')?.getImageData(0, 0, 1, 1);
  }
  paint();
  // The first time, the letters are still on their way. The pictures are painted again where they are.
  if (!document.fonts.check(fontOf(1))) drawn.late = document.fonts.load(fontOf(1)).then(paint);
  return drawn;
}

/** Words that were painted before, the longest unused first. Painting takes long enough to hold up the game. */
const kept = new Map<string, ReturnType<typeof paintLetters>>();
/** Each is a megabyte or two. This is enough for everything one match says, or what was painted ahead would be thrown away before it is said. */
const MOST_KEPT = 45;

function painted(lines: readonly Line[], options: Required<Options>): ReturnType<typeof paintLetters> {
  const key = JSON.stringify([lines, options]);
  const found = kept.get(key);
  // A picture can only be in one place, so words that are still on the screen somewhere are painted again.
  if (found?.back.isConnected) return paintLetters(lines, options);
  const drawn = found ?? paintLetters(lines, options);
  kept.delete(key);
  kept.set(key, drawn);
  const [oldest] = kept.keys();
  if (kept.size > MOST_KEPT && oldest !== undefined) kept.delete(oldest);
  for (const animation of drawn.moves) animation.cancel();
  drawn.moves = [];
  return drawn;
}

/**
 * Takes the painted words out of a page that is about to go. The pictures are kept for the next time, and as long as they are still
 * in it, the whole page and the match behind it would be kept with them.
 */
export function takeLettersOut(page: Node): void {
  for (const { back, faces, shines } of kept.values()) {
    if (page.contains(back)) for (const each of [back, ...faces, ...shines]) each.remove();
  }
}

/** Paints words that will be needed, at a moment when nobody minds waiting. */
export function paintAhead(lines: readonly Line[], options: Options): void {
  painted(lines, withUsual(options));
}
const withUsual = ({ edge, backing = '#170b36', pixelsPerEm = 144 }: Options): Required<Options> => ({ edge, backing, pixelsPerEm });

/**
 * Big comic-book letters. They are painted once, into one picture with everything behind them and one for each
 * letter, because outlines and glows are far too slow to draw again for every frame. Move the pictures with
 * `transform` and `opacity` only, which the graphics card does by itself. The same words are kept for the next time:
 * take the old ones off the screen first.
 */
export function createLettering(lines: readonly Line[], options: Options) {
  const drawn = painted(lines, withUsual(options));
  const { back, faces, shines } = drawn;
  const element = document.createElement('div');
  element.className = 'lettering';
  element.ariaHidden = 'true';
  element.append(back, ...faces, ...shines);
  const fit = () => Object.assign(element.style, { width: `${drawn.width}em`, height: `${drawn.height}em` });
  fit();
  void drawn.late?.then(fit);
  const move = (part: HTMLElement, frames: Keyframe[], timing: KeyframeAnimationOptions) => void drawn.moves.push(part.animate(frames, timing));

  return {
    element,
    /** Each letter slams down onto the backing, one after another, `each` milliseconds apart. */
    land(each: number, delay = 0) {
      // There on the very first picture, for the letters to land on.
      move(back, [{ transform: 'scale(0.5, 0.2)', opacity: 0.5 }, { transform: 'scale(1.08, 1.12)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }],
        { duration: 200, delay, fill: 'backwards', easing: 'ease-out' });
      faces.forEach((letter, i) => move(letter, [
        { transform: 'translate(0.5em, -1.1em) scale(2.6) rotate(14deg)', opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { opacity: 1, offset: 0.2 },
        { transform: 'scale(1.12, 0.74)', opacity: 1, offset: 0.42, easing: 'ease-out' },
        { transform: 'translateY(-0.13em) scale(0.95, 1.12)', opacity: 1, offset: 0.68, easing: 'ease-in-out' },
        { transform: 'none', opacity: 1 },
      ], { duration: 330, delay: delay + i * each, fill: 'backwards' }));
    },
    /** One low hop each, along the row, so that it is alive while it is being read. Higher, and they would leave the backing. */
    hop(delay: number, each: number) {
      faces.forEach((letter, i) => move(letter, [{ translate: '0 0' }, { translate: '0 -0.09em', offset: 0.4 }, { translate: '0 0' }],
        { duration: 300, delay: delay + i * each, easing: 'ease-in-out' }));
    },
    /** A bright band that runs across the words once. */
    glint(delay: number) {
      shines.forEach((shine, i) => move(shine, [{ opacity: 0 }, { opacity: 0.9, offset: 0.4 }, { opacity: 0 }],
        { duration: 260, delay: delay + i * 22, easing: 'ease-in-out' }));
    },
  };
}

/** The setting for a calmer picture, or what the computer asks for on a page that has no settings. */
export const isCalm = () => {
  const { calm } = document.documentElement.dataset;
  return calm === undefined ? matchMedia('(prefers-reduced-motion: reduce)').matches : calm === 'true';
};
