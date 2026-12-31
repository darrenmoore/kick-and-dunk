import type { Arena } from '../content/arena.ts';
import { formation } from '../content/lookup.ts';
import type { Point } from './arena_shape.ts';
import type { MatchSetup, PlayerState } from './types.ts';

export interface Spot extends Point { role: 'player' | 'keeper' }

/** Where one side stands before kick-off, each facing the other end. */
export function startingSpots({ pitch }: Arena, side: 'left' | 'right', playersPerSide: number): Spot[] {
  // Turned half way round for the right-hand side, so neither team gets the better places.
  const way = side === 'left' ? 1 : -1;
  return formation(playersPerSide).map(({ role, x, z }) => ({
    role: role === 'keeper' ? 'keeper' : 'player',
    x: (way * x * pitch.length) / 2,
    z: (way * z * pitch.width) / 2,
  }));
}

/** Everyone at kick-off. A team that scores on the right starts on the left. */
export function startingPlayers({ arena, players, attacks }: MatchSetup): PlayerState[] {
  const spots = new Map([...new Set(players.map(({ team }) => team))].map((team) => {
    const side = attacks[team]?.includes('right') ? 'left' : 'right';
    return [team, { side, free: startingSpots(arena, side, players.filter((player) => player.team === team).length) }];
  }));
  return players.map(({ id, team, role }) => {
    const { side, free } = spots.get(team) ?? { side: 'left', free: [] };
    const wanted = free.findIndex((spot) => spot.role === role);
    const [spot] = free.splice(Math.max(0, wanted), 1);
    return {
      id, team, role,
      position: { x: spot?.x ?? 0, y: 0, z: spot?.z ?? 0 },
      velocity: { x: 0, y: 0, z: 0 },
      facing: side === 'left' ? Math.PI / 2 : -Math.PI / 2,
      action: 'run',
      actionTime: 0,
      ball: null,
      charge: 0,
      energy: 1,
      quick: 0,
      sprinting: false,
      move: null,
      can: {},
    };
  });
}
