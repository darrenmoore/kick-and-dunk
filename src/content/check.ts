type Fields = Record<string, unknown>;

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const COLOR = /^#[0-9a-f]{6}$/i;

/** An id for a name that is not taken yet: "Zoë B" is zoe-b, then zoe-b-2. `nameless` is for names with no letters. */
export function freeId(name: string, taken: readonly string[], nameless: string): string {
  const base =
    name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || nameless;
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** Checks for anything loaded from a file. Each one throws, naming the first field that is wrong. */
export function checksFor(what: string) {
  function fail(field: string, wanted: string): never {
    throw new Error(`${what} ${field} should be ${wanted}`);
  }
  return {
    fail,
    object(value: unknown, field: string): Fields {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(field, 'an object');
      return value as Fields;
    },
    list(value: unknown, field: string): unknown[] {
      if (!Array.isArray(value)) fail(field, 'a list');
      return value;
    },
    name(value: unknown, field: string, longest: number): string {
      if (typeof value !== 'string' || !value.trim() || value.length > longest) fail(field, `1 to ${longest} letters`);
      return value.trim();
    },
    slug(value: unknown, field: string): string {
      if (typeof value !== 'string' || !SLUG.test(value)) fail(field, 'lower-case words joined by dashes');
      return value;
    },
    color(value: unknown, field: string): string {
      if (typeof value !== 'string' || !COLOR.test(value)) fail(field, 'a colour like #ff8800');
      return value;
    },
    within(value: unknown, field: string, limit: { readonly min: number; readonly max: number }): number {
      if (typeof value !== 'number' || !(value >= limit.min && value <= limit.max)) {
        fail(field, `between ${limit.min} and ${limit.max}`);
      }
      return value;
    },
  };
}
