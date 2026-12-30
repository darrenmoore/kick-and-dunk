import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { createShowcase } from '../../presentation/showcase.ts';
import { nightStreet } from '../night_street.ts';
import { titleCast } from './title_cast.ts';

/** The players behind the title, in a `.scene` that shows itself once everybody is there. */
export function createTitleScene(stage: HTMLElement, quality: Quality) {
  const container = el('div', { className: 'scene' });
  stage.append(container);
  const showcase = createShowcase(container, {
    arena: nightStreet(), quality, cast: titleCast(), camera: cfg('showcase.title.camera'),
  });
  void showcase.ready.then(() => container.classList.add('shown'));
  return {
    /** She pressed Play. */
    cheer() {
      showcase.play('cheer');
      showcase.setFace('laughing');
      for (const side of ['left', 'right'] as const) showcase.onScore(side);
    },
    dispose() {
      showcase.dispose();
      container.remove();
    },
  };
}
export type TitleScene = ReturnType<typeof createTitleScene>;
