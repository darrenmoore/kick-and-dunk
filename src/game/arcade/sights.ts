/**
 * What a piece of scenery looks like in the little picture of an arena: the inside of an SVG 100 by 100, with the ground at 64. Named as the
 * piece, so an arena made from these has a picture by itself. A piece that is not in here is left out of the picture.
 */

const palm = (x: number, size: number) => `<g transform="translate(${x} 66) scale(${size})"><path d="M-2 0Q2-16-1-30L3-30Q6-14 3 0Z" fill="#8a5a34" /><path fill="#1fa653" d="M1-31Q-14-42-24-28-12-34 1-29-6-22-14-12 0-20 2-29 8-20 18-14 11-25 3-30 16-34 26-24 20-40 2-31-2-44-14-46-3-40 1-31Z" /></g>`;
const blossom = (x: number, size: number) => `<g transform="translate(${x} 66) scale(${size})"><path d="M-3 0-2-18-8-26-5-27 0-21 5-28 8-27 3-17 4 0Z" fill="#7a4a42" /><g fill="#ff9cc6"><circle cx="-11" cy="-28" r="10" /><circle cx="11" cy="-28" r="10" /><circle cy="-36" r="12" /></g><g fill="#ffd0e4"><circle cx="-8" cy="-33" r="5" /><circle cx="7" cy="-37" r="6" /></g></g>`;
const lantern = (x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size})"><circle r="9" fill="#ffb84a" opacity=".35" /><path d="M-4-5H4L5 4H-5Z" fill="#ffcf5a" /><path d="M-5 4H5V6H-5Z" fill="#e0702a" /></g>`;

const blocks = (list: readonly (readonly [x: number, width: number, height: number, color: string])[], windows: string) => list.map(([x, width, height, color]) => {
  const lit = Array.from({ length: Math.floor((height - 4) / 7) * 2 }, (_, i) =>
    `<rect x="${x + width * (i % 2 ? 0.6 : 0.2)}" y="${64 - height + 4 + Math.floor(i / 2) * 7}" width="${width * 0.2}" height="3.4" />`).join('');
  return `<rect x="${x}" y="${64 - height}" width="${width}" height="${height}" fill="${color}" /><g fill="${windows}">${lit}</g>`;
}).join('');

export const SIGHTS: Readonly<Record<string, string>> = {
  'snowy-mountain': '<path d="M14 64 44 20Q50 14 56 20L86 64Z" fill="#5f7fd0" /><path d="M33 36 44 20Q50 14 56 20L67 36 60 33 55 40 49 34 43 41 39 34Z" fill="#fff" />',
  'wooden-gate': '<g fill="#ef4a2f"><path d="M26 33Q50 39 74 33L76 39Q50 44 24 39Z" /><path d="M32 46H68V50H32Z" /><path d="M34 40H39V66H33.500ZM61 40H66L66.500 66H61Z" /></g>',
  'cherry-tree': blossom(12, 1) + blossom(88, 1.1),
  'blossom-hills': '<path d="M0 64V54Q14 44 30 55 50 46 70 55 86 44 100 54V64Z" fill="#7fcf6a" />',
  'temple-river': '<g><path d="M8 66H92V60H8Z" fill="#3f8fd0" /><path fill="#ff8a2a" d="M28 46Q40 42 50 26 60 42 72 46L70 50H30Z" /><path fill="#ffc93c" d="M49 10H51L53 27H47ZM34 50H66V54H34Z" /><path fill="#ffe9b4" d="M36 54H64V62H36Z" /><path fill="#a34a1e" d="M46 55H54V62H46Z" /></g>',
  'sky-lanterns': lantern(16, 20, 0.9) + lantern(34, 9, 0.6) + lantern(82, 16, 0.8) + lantern(70, 30, 0.6) + lantern(10, 40, 0.6),
  skyscrapers: blocks([[4, 13, 26, '#8d68d8'], [18, 12, 42, '#4a78e0'], [31, 13, 32, '#ff8a5a'], [45, 13, 52, '#3563d0'], [59, 12, 36, '#8d68d8'], [72, 13, 46, '#4a78e0'], [86, 12, 28, '#ff8a5a']], '#ffe38a'),
  city: blocks([[2, 14, 22, '#4a3a8c'], [17, 11, 34, '#3a2d78'], [29, 14, 26, '#54429a'], [44, 12, 40, '#3a2d78'], [57, 14, 28, '#4a3a8c'], [72, 11, 36, '#3a2d78'], [84, 14, 24, '#54429a']], '#ffd76a'),
  floodlight: [14, 86].map((x) => `<path d="M${x - 1} 30H${x + 1}V66H${x - 1}Z" fill="#2a2450" /><path d="M${x - 9} 20H${x + 9}V32H${x - 9}Z" fill="#2a2450" /><g fill="#dff4ff"><circle cx="${x - 5}" cy="26" r="3" /><circle cx="${x}" cy="26" r="3" /><circle cx="${x + 5}" cy="26" r="3" /></g>`).join(''),
  'palm-tree': palm(8, 1.05) + palm(91, 1.2),
  'coconut-palm': palm(10, 1.3) + palm(92, 1.1),
  'round-mountains': '<path d="M18 64Q22 22 40 24 52 26 56 64Z" fill="#2f9a5c" /><path d="M46 64Q52 38 64 38 78 40 82 64Z" fill="#46b56a" />',
  'beach-sea': '<path d="M0 54H100V66H0Z" fill="#22a8d0" /><path d="M0 57Q12 54 25 57T50 57 75 57 100 57V59Q88 56 75 59T50 59 25 59 0 59Z" fill="#a8ecf4" />',
  mural: '<path d="M0 56H100V66H0Z" fill="#6a4fd0" /><path d="M20 58 24 64H16ZM80 58 84 64H76ZM46 58H54V64H46Z" fill="#ff4fd8" />',
};
