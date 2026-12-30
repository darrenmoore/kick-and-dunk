import type { Seat } from './seats.ts';

const PAD = '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M18 5h28c9 0 14 11 15 22 0 9-8 11-13 3l-3-4H19l-3 4C11 38 3 36 3 27 4 16 9 5 18 5ZM19 11v9m-4.500-4.500h9M43 12h.1M48 17h.1M43 21h.1M38 17h.1" /></svg>';
/** With the half that is somebody's filled in. */
const keys = (seat: Seat) => `<svg viewBox="0 0 64 40" aria-hidden="true">
  ${seat === 'left' ? '<path fill="currentcolor" opacity=".45" d="M32 4H8Q2 4 2 10V30Q2 36 8 36H32Z" />' : seat === 'right' ? '<path fill="currentcolor" opacity=".45" d="M32 4H56Q62 4 62 10V30Q62 36 56 36H32Z" />' : ''}
  <rect x="2" y="4" width="60" height="32" rx="6" /><path d="M10 13h4m6 0h4m6 0h4m6 0h4m6 0h4M10 21h4m6 0h4m6 0h4m6 0h4m6 0h4M18 29h28" /></svg>`;

/** A little picture of what somebody plays on. An outline in the colour of the text: the page says how thick. */
export const devicePicture = (seat: Seat): string => (typeof seat === 'number' ? PAD : keys(seat));

/** For beside the picture, which says already that it is a keyboard. */
export const deviceShort = (seat: Seat): string => (seat === 'left' ? 'Left side' : seat === 'right' ? 'Right side' : deviceName(seat));

export const deviceName = (seat: Seat): string => (typeof seat === 'number' ? 'Controller' : { keyboard: 'Keyboard', left: 'Keyboard, left side', right: 'Keyboard, right side' }[seat]);
