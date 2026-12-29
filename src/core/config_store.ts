type Leaf = string | number | boolean | null | readonly unknown[];

/** Every dotted path into T: 'player' | 'player.runSpeed' | … */
export type ConfigPath<T> = T extends Leaf
  ? never
  : { [K in keyof T & string]: K | `${K}.${ConfigPath<T[K]>}` }[keyof T & string];

export type ConfigValue<T, P extends string> = P extends `${infer Head}.${infer Rest}`
  ? Head extends keyof T
    ? ConfigValue<T[Head], Rest>
    : never
  : P extends keyof T
    ? T[P]
    : never;

export type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

export interface ConfigStore<T> {
  get<P extends ConfigPath<T>>(path: P): DeepReadonly<ConfigValue<T, P>>;
  /** Changes a value while playing. Nothing is written to disk. */
  set<P extends ConfigPath<T>>(path: P, value: ConfigValue<T, P>): void;
  /** Back to the values in the files. */
  reset(): void;
}

type Node = Record<string, unknown>;

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function kindOf(value: unknown): string {
  if (value === null) return 'null';
  return Array.isArray(value) ? 'array' : typeof value;
}

/** Finds the object holding the last key of the path, and fails loudly on a path that does not exist. */
function locate(root: Node, path: string): { parent: Node; key: string } {
  const keys = path.split('.');
  const key = keys.pop() ?? '';
  let parent: Node = root;
  for (const step of keys) {
    const next = Object.hasOwn(parent, step) ? parent[step] : undefined;
    if (!isNode(next)) throw new Error(`No config value at "${path}"`);
    parent = next;
  }
  if (!Object.hasOwn(parent, key)) throw new Error(`No config value at "${path}"`);
  return { parent, key };
}

export function createConfigStore<T extends object>(files: T): ConfigStore<T> {
  let values = structuredClone(files) as Node;

  return {
    get(path) {
      const { parent, key } = locate(values, path);
      // The path type is worked out from the same object, so the value has the type it promises.
      return parent[key] as never;
    },
    set(path, value) {
      const { parent, key } = locate(values, path);
      if (kindOf(parent[key]) !== kindOf(value) || Number.isNaN(value)) {
        throw new Error(`Config "${path}" is ${kindOf(parent[key])}, not ${String(value)}`);
      }
      parent[key] = structuredClone(value);
    },
    reset() {
      values = structuredClone(files) as Node;
    },
  };
}
