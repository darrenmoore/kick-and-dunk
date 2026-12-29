import { el } from '../../../tools/shared/dom.ts';
import { move } from '../../content/lookup.ts';
import combo, { readyCombos } from '../../presentation/graphics/combo.ts';
import hypeBar from '../../presentation/graphics/hype-bar.ts';
import { addGraphic } from '../../presentation/library/graphic.ts';
import type { MatchEvent, MatchState, Side } from '../../simulation/types.ts';

/** The combo and the Hype bar of one team, for whoever plays in it. */
export function createHype(layer: HTMLElement, { team, scoresIn, hasSuper, isLeft = false }: {
  team: string;
  /** The combo is on the other side, or it would hide the hoop just as she throws. */
  scoresIn: Side;
  /** Without a super there is nothing to fill a bar for. */
  hasSuper: boolean;
  /** At the left of the picture, for the first of two teams that each have a bar. */
  isLeft?: boolean;
}) {
  readyCombos();
  const tricks = addGraphic(layer, combo);
  const bar = hasSuper ? addGraphic(layer, hypeBar) : undefined;
  bar?.element.classList.toggle('at-left', isLeft);
  const side = scoresIn === 'left' ? 'right' : 'left';
  const tip = el('p', { className: 'super-tip' });
  bar?.element.append(tip);
  let list: { text: string; points: number }[] = [];
  let shownFull: number | undefined;
  tricks.show({ count: 0, tricks: [], side });

  return {
    /** They move by themselves, and have to be stopped when the match is. */
    elements: [tricks.element, ...(bar ? [bar.element] : [])],
    onEvent(event: MatchEvent): void {
      if (event.type !== 'trick' || event.team !== team) return;
      list = [...list, { text: `${move(event.move).name}!`, points: event.points }];
      tricks.show({ count: event.count, tricks: list, side });
    },
    /** `people` are those of the team whom persons play. `isReady`: C would do the super now. */
    update({ hype, balls }: MatchState, people: readonly string[], isReady: boolean): void {
      const now = hype[team];
      if (!now) return;
      if (list.length && now.count === 0) tricks.show({ count: 0, tricks: list = [], side });
      if (!bar) return;
      if (now.full !== shownFull) bar.show({ hype: shownFull = now.full });
      const held = balls.find(({ holder }) => holder !== null && people.includes(holder))?.held;
      // In her hands and far from a hoop, C only puts it down.
      const text = now.full < 1 || isReady ? '' : !held ? 'Get the ball!' : held === 'hands' ? 'To the hoop!' : '';
      if (tip.textContent !== text) tip.textContent = text;
    },
  };
}
