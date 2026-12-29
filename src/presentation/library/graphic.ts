import './graphics.css';

/**
 * Something flat that lies on top of the picture, such as big words or a meter. One file each in graphics/,
 * with the graphic as its default export. It says how the thing looks, never when it is shown.
 */
export interface Graphic<State> {
  label: string;
  /** Where it goes in a match. The classes are in graphics.css. */
  place: 'top' | 'banner' | 'middle' | 'headline' | 'top-right' | 'bottom-right';
  /** Never seen together with the others, so the library's "All together" leaves it out. */
  alone?: true;
  /**
   * What the library can show it with. The key is what the button says. Several states are shown one after
   * another, a moment apart, so that a change can be seen happening.
   */
  samples: Readonly<Record<string, readonly State[]>>;
  build(): BuiltGraphic<State>;
}

export interface BuiltGraphic<State> {
  element: HTMLElement;
  /** Call it when something changes, or to play it again. */
  show(state: State): void;
}

/** Only here so that a graphic gets its own state typed. */
export const defineGraphic = <State>(graphic: Graphic<State>): Graphic<State> => graphic;

/** Puts one on top of the picture, where it belongs. `layer` has to cover the picture. */
export function addGraphic<State>(layer: HTMLElement, { place, build }: Graphic<State>): BuiltGraphic<State> {
  const built = build();
  built.element.classList.add('graphic', `at-${place}`);
  layer.append(built.element);
  return built;
}
