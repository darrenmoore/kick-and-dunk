import type { Arena } from '../../content/arena.ts';
import type { cameraView } from '../../content/lookup.ts';
import type { Vec3 } from '../../simulation/types.ts';

export interface Moving { at: Vec3; velocity: Vec3 }

export interface Look {
  /** Whoever a person is playing. Empty when the computer plays everybody. */
  people: readonly Moving[];
  balls: readonly Moving[];
  pitch: Arena['pitch'];
  /** From -1 to 1: towards the end where somebody scores who has the ball now. Changes gently. */
  lean: number;
  /** This view's entry in content/config/camera.json. */
  numbers: ReturnType<typeof cameraView>;
}

/**
 * One way to look at a match: a file in views/ and an entry in camera.json, both called by its id. It only says which spot on the
 * ground it would like to look at and how near. The director keeps the ball and the people in, whatever it asks for.
 */
export interface View {
  /** `near` 1 shows the whole pitch, 0.5 stands half as far away. */
  wants(look: Look): { x: number; z: number; near: number };
}

const files = import.meta.glob<View>('./views/*.ts', { eager: true, import: 'default' });
export const views: Readonly<Record<string, View>> =
  Object.fromEntries(Object.entries(files).map(([path, view]) => [path.replace(/^.*\/|\.ts$/g, ''), view]));

export function viewOf(id: string): View {
  const found = Object.hasOwn(views, id) ? views[id] : undefined;
  if (!found) throw new Error(`There is no src/presentation/camera/views/${id}.ts`);
  return found;
}
