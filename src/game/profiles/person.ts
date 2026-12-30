/** The things of one person that are copied, as the browser keeps them. Whoever reads them has to check what is in there. */
export type Fields = Record<string, unknown>;
export const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

export const PARTS = ['player', 'campaign', 'training'] as const;
export type Part = (typeof PARTS)[number];

/** What somebody has. What is missing is not known here, which never means that it was deleted. */
export type Things = Partial<Record<Part, Fields>> & { gone?: boolean };
/** When something last changed, by the clock of this computer. It decides only between two changes to the same thing. */
export type Changed = Partial<Record<Part | 'gone', number>>;

/** Somebody's file in content/progress/. */
export interface Person extends Things {
  /** One higher each time. */
  save: number;
  /**
   * Made up once, with their player, because two browsers can both have given the same id to somebody. Stars from before there was a player belong to
   * whoever gets that id.
   */
  born?: string;
  changed: Changed;
}

/** The id becomes the name of a file, so nothing else may get past this. */
export const ID = /^(one|p[1-9]\d{0,8})$/;

export const isChanged = (value: unknown): value is Changed => isFields(value) && Object.values(value).every((when) => typeof when === 'number');

const isBorn = (value: unknown): boolean => typeof value === 'string' && value !== '';
export const isPerson = (value: unknown): value is Person =>
  isFields(value) && Number.isSafeInteger(value.save) && Number(value.save) > 0 && (value.player === undefined && value.born === undefined || isBorn(value.born)) && isChanged(value.changed)
  && PARTS.every((part) => value[part] === undefined || isFields(value[part])) && (value.gone === undefined || typeof value.gone === 'boolean');

export const numberOf = (id: string): number => (id === 'one' ? 1 : ID.test(id) ? Number(id.slice(1)) : 0);
export const inOrder = (one: string, two: string): number => numberOf(one) - numberOf(two);
/** One higher than the highest there has ever been, because an id that is used again would bring another one's things with it. */
export const nextId = (ids: Iterable<string>): string => `p${Math.max(1, ...[...ids].map(numberOf)) + 1}`;
