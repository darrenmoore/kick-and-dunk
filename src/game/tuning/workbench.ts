import type { Camera, Object3D, Scene } from 'three';
import { el } from '../../../tools/shared/dom.ts';
import type { Arena } from '../../content/arena.ts';
import { disposeAll } from '../../presentation/arena/dispose.ts';
import { buildShapeOverlay } from '../../presentation/arena/overlay.ts';
import type { Computer } from '../../simulation/ai/bot.ts';
import type { MatchState } from '../../simulation/types.ts';
import { createSliders } from './sliders.ts';
import { createThoughts } from './thoughts.ts';
import './tuning.css';

const REFRESH_SECONDS = 0.25;

/** For the owner: sliders for how it plays, what is going on as text, and what the ball really hits. */
export function createWorkbench({ arena, scene, open, computer }: { arena: Arena; scene: Scene; open: boolean; computer?: Computer }) {
  let overlay: Object3D | undefined;
  const walls = el('input', { type: 'checkbox' });
  walls.addEventListener('change', () => {
    if (overlay) disposeAll(overlay);
    overlay = walls.checked ? buildShapeOverlay(arena) : undefined;
    if (overlay) scene.add(overlay);
    walls.blur();
  });

  const thoughts = createThoughts();
  const thinks = el('input', { type: 'checkbox' });
  thinks.addEventListener('change', () => {
    thoughts.element.hidden = !thinks.checked;
    thinks.blur();
  });

  const state = el('pre');
  const panel = el('aside', { className: 'tuning', hidden: !open, ariaLabel: 'Tuning' },
    ...createSliders(computer), el('label', {}, walls, 'Show what the ball hits'), el('label', {}, thinks, 'Show what the computer wants'), state);
  const button = el('button', { type: 'button', className: 'tuning-open', ariaLabel: 'Tuning', title: 'Tuning' });
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4" /></svg>';
  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    button.blur();
  });

  let frames = 0;
  let waited = 0;
  let longestStep = 0;

  return {
    element: el('div', { className: 'workbench' }, panel, button),
    /** Lies over the picture of the match. */
    thoughts: thoughts.element,
    /** How long one step of the simulation took. */
    stepped(milliseconds: number) {
      longestStep = Math.max(longestStep, milliseconds);
    },
    update(match: MatchState, seconds: number, drawCalls: number, thrills: { now: number; hush: boolean }, { notes, camera }: { notes(): Record<string, string>; camera: Camera }) {
      if (thinks.checked) thoughts.draw(match, notes(), camera);
      frames++;
      waited += seconds;
      if (waited < REFRESH_SECONDS) return;
      if (!panel.hidden) {
        const speed = ({ x, y, z }: { x: number; y: number; z: number }) => Math.hypot(x, y, z).toFixed(1);
        state.textContent = [
          ...(match.clock ? [`clock: ${match.clock.phase}  ${match.clock.seconds.toFixed(2)} s${match.clock.golden ? '  golden' : ''}  ${Object.values(match.score).join('-')}`] : []),
          ...match.players.map(({ id, action, actionTime, velocity, position, charge }) =>
            `${id}: ${action} ${actionTime.toFixed(1)}s  ${speed(velocity)} m/s  up ${position.y.toFixed(2)}  charge ${charge.toFixed(2)}`),
          ...match.balls.map(({ held, holder, velocity, position, live }) =>
            `ball: ${held}${holder ? ` of ${holder}` : ''}  ${speed(velocity)} m/s  up ${position.y.toFixed(2)}${live ? '' : '  scored'}`),
          ...(computer ? [`${computer.difficulty}, ${computer.style ?? 'no style'}  ${Object.entries(match.help).map(([id, help]) => `help for ${id} ${help.toFixed(2)}`).join('  ') || 'no help'}  sharper ${match.sharper.toFixed(2)}`] : []),
          `excitement ${thrills.now.toFixed(2)}${thrills.hush ? '  hush' : ''}`,
          `dragging ${match.dragging.toFixed(2)}`,
          `step ${longestStep.toFixed(2)} ms at most  ${Math.round(frames / waited)} frames/s  ${drawCalls} draws`,
        ].join('\n');
      }
      frames = 0;
      waited = 0;
      longestStep = 0;
    },
    dispose() {
      if (overlay) disposeAll(overlay);
    },
  };
}
