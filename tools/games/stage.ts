import { type Arena, parseArena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { type Character, parseCharacter } from '../../src/content/character.ts';
import { savedCharacters } from '../../src/content/character_files.ts';
import { enrol } from '../../src/content/lookup.ts';
import type { Playback } from '../../src/game/saved/playback.ts';
import type { SavedGame } from '../../src/game/saved/saved_game.ts';
import { aimArenaCamera } from '../../src/presentation/arena/camera.ts';
import { createArenaModel } from '../../src/presentation/arena/model.ts';
import { addLights } from '../../src/presentation/lighting.ts';
import { createMatchView } from '../../src/presentation/match/view.ts';
import { createViewport } from '../../src/presentation/viewport.ts';

/** As it was then. What this game can no longer read is drawn as it is now, so that an old game can still be watched. */
function arenaOf({ start: { recipe: { setup: { arena } } } }: SavedGame): Arena {
  try {
    return parseArena(arena);
  } catch (error) {
    const now = savedArenas();
    const instead = now.find(({ id }) => id === arena.id) ?? now[0];
    if (!instead) throw error;
    return instead;
  }
}

function castOf({ start: { cast, recipe } }: SavedGame): Character[] {
  const now = savedCharacters();
  return recipe.setup.players.flatMap(({ id, team, role }) => {
    try {
      return [parseCharacter(cast.find((each) => each.id === id))];
    } catch {
      const instead = now.find((each) => each.id === id) ?? now.find((each) => each.role === role);
      return instead ? [{ ...instead, id, team: instead.id === id ? instead.team : team }] : [];
    }
  });
}

/** So that arms and legs are where they belong after a jump in time, and not half way from where they were. */
const SETTLE = { times: 6, seconds: 0.05 };

/** One saved match on the pitch, drawn with the game's own code. `onFrame` says which step to show, and may fall between two. */
export function createStage(container: HTMLElement, game: SavedGame, { stateAt, stepsPerSecond, last, events }: Playback, onFrame: (seconds: number) => number) {
  const arena = arenaOf(game);
  for (const [id, made] of Object.entries(game.start.teams ?? {})) enrol(id, made);
  const viewport = createViewport(container, draw);
  const { scene, camera, canvas } = viewport;
  canvas.setAttribute('role', 'img');
  canvas.ariaLabel = `Game ${game.number}`;
  addLights(scene, arena.light, Math.hypot(arena.pitch.length, arena.pitch.width) / 2 + arena.goal.depth + 1);
  const ground = createArenaModel(arena);
  const view = createMatchView(castOf(game), { people: game.start.recipe.people, camera });
  scene.add(ground.object, view.object);
  let shown = -1;

  function draw(seconds: number) {
    const step = Math.min(last, onFrame(seconds));
    const moved = (step - shown) / stepsPerSecond;
    const whole = Math.floor(step);
    const [before, now] = [stateAt(whole), stateAt(Math.min(last, whole + 1))];
    aimArenaCamera(camera, arena);
    camera.updateMatrixWorld();
    if (shown < 0 || moved < 0 || moved > 1) for (let i = 0; i < SETTLE.times; i++) view.draw(before, before, 0, SETTLE.seconds);
    else for (const event of events) if ((event.type === 'goal' || event.type === 'hoop') && event.step > shown && event.step <= step) ground.onScore(event.side);
    view.draw(before, now, step - whole, moved > 0 && moved <= 1 ? moved : 0);
    ground.update(seconds);
    shown = step;
  }

  return {
    dispose() {
      view.dispose();
      ground.dispose();
      viewport.dispose();
    },
  };
}
export type Stage = ReturnType<typeof createStage>;
