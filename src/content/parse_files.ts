/** Everything that parses. A broken file is left out with a warning, so it cannot stop the game. */
export function parseFiles<T>(files: Readonly<Record<string, unknown>>, parse: (value: unknown) => T): T[] {
  return Object.entries(files).flatMap(([path, value]) => {
    try {
      return [parse(value)];
    } catch (error) {
      console.warn(`Left out ${path}:`, error);
      return [];
    }
  });
}
