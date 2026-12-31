/** Every piece, and the states it can be seen in. The library makes its Menus tab from this without the CSS of the menus, which would change the tool itself. */
export const PIECES = {
  buttons: { label: 'Buttons', states: ['Usual', 'Cannot be pressed'] },
  cards: { label: 'Cards', states: ['Usual', 'The longest name'] },
  setting: { label: 'Setting cards', states: ['Usual', 'The longest name'] },
  doors: { label: 'Doors', states: ['Usual'] },
  rows: { label: 'Rows', states: ['Off', 'On', 'Cannot be changed'] },
  tabs: { label: 'Tabs', states: ['Usual', 'Two people', 'The longest name'] },
  boxes: { label: 'Name and number', states: ['Usual', 'The longest name', 'Typing'] },
  keys: { label: 'Keys', states: ['Usual', 'Waiting for a key', 'Held down'] },
  lessons: { label: 'Lessons', states: ['One lesson each', 'Groups'] },
  ask: { label: 'A question', states: ['Usual', 'The longest name'] },
  choices: { label: 'All to pick from', states: ['Three', 'Six', 'Twelve', 'The longest name'] },
} as const satisfies Readonly<Record<string, { label: string; states: readonly string[] }>>;
export type PieceId = keyof typeof PIECES;
export const isPiece = (id: string): id is PieceId => Object.hasOwn(PIECES, id);
