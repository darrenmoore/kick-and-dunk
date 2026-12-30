import type { Character } from '../../content/character.ts';
import type { Team } from '../../content/lookup.ts';
import type { MatchEvent } from '../../simulation/types.ts';
import type { Recipe } from '../start_match.ts';
import type { PackedCommands } from './commands.ts';
import type { KeptSettings, SettingChange } from './settings_kept.ts';
import type { PackedTrack } from './track.ts';

/** Everything that is known before the first step. */
export interface Start {
  /** When it was played, as in 2026-12-28T15:04:00.000Z. */
  at: string;
  mode: string;
  recipe: Recipe;
  /** How everybody looked, because players are changed and deleted later. */
  cast: readonly Character[];
  /** The teams that people made, as they were. The others are in teams.json. */
  teams?: Readonly<Record<string, Team>>;
  settings: KeptSettings;
  /** Steps for one second. */
  stepsPerSecond: number;
  /** Only so many steps are kept, counted back from the last one. Practice has no end. */
  keepSteps: number;
}

/** What happened, and the step it happened in. A kick also says how far it had been charged. */
export type SavedEvent = MatchEvent & { step: number; charge?: number };

/** A few seconds of a match. Each can be read without the ones before it. */
export interface Part {
  /** Its first and last step. The first step of a match is 1. */
  from: number;
  to: number;
  /** By person. */
  commands: Readonly<Record<string, PackedCommands>>;
  events: readonly SavedEvent[];
  /** Settings that somebody changed while playing. */
  changes?: readonly SettingChange[];
  track: PackedTrack;
  /** At the end of this part. */
  score: Readonly<Record<string, number>>;
}

/** One file in temp/games/. */
export interface SavedGame {
  version: 1;
  number: number;
  /** Made up by the page that played it, so that sending something twice does no harm. */
  id: string;
  start: Start;
  parts: Part[];
}

/** What a list of games says about each. */
export interface GameSummary {
  number: number;
  at: string;
  mode: string;
  people: string[];
  teams: string[];
  score: Record<string, number>;
  seconds: number;
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isStep = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 1e9;
const isText = (value: unknown, longest: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= longest;

export const isGameId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9-]{8,64}$/.test(value);

/** Enough of a check that nothing else ends up in the folder. The rest is as good as the page that sent it. */
export function isStart(value: unknown): value is Start {
  if (!isObject(value) || !isObject(value.recipe) || !isObject(value.recipe.setup)) return false;
  const { players } = value.recipe.setup;
  return isText(value.at, 40) && !Number.isNaN(Date.parse(value.at)) && isText(value.mode, 40)
    && Array.isArray(value.recipe.people) && value.recipe.people.every((id) => isText(id, 80))
    && Array.isArray(players) && players.length > 0 && players.every((each) => isObject(each) && isText(each.id, 80) && isText(each.team, 80))
    && Array.isArray(value.cast) && isObject(value.settings)
    && isStep(value.stepsPerSecond) && value.stepsPerSecond > 0 && isStep(value.keepSteps);
}

export function isPart(value: unknown): value is Part {
  return isObject(value) && isStep(value.from) && isStep(value.to) && value.from <= value.to
    && isObject(value.commands) && isObject(value.track) && isObject(value.score)
    && Object.values(value.score).every((points) => typeof points === 'number')
    && Array.isArray(value.events) && value.events.every((event) => isObject(event) && isStep(event.step) && isText(event.type, 40));
}

export function isSavedGame(value: unknown): value is SavedGame {
  return isObject(value) && value.version === 1 && isStep(value.number) && isGameId(value.id) && isStart(value.start)
    && Array.isArray(value.parts) && value.parts.every(isPart);
}

/** Puts on the parts that are not there yet, and drops the oldest when there is more than is kept. */
export function withParts(game: SavedGame, more: readonly Part[]): SavedGame {
  const parts = [...game.parts];
  for (const part of more) if (part.from > (parts.at(-1)?.to ?? 0)) parts.push(part);
  const first = (parts.at(-1)?.to ?? 0) - game.start.keepSteps;
  return { ...game, parts: parts.filter(({ to }) => to > first) };
}

export function summaryOf({ number, start: { at, mode, recipe, stepsPerSecond }, parts }: SavedGame): GameSummary {
  const steps = parts.reduce((sum, { from, to }) => sum + to - from + 1, 0);
  return {
    number, at, mode,
    people: [...recipe.people],
    teams: [...new Set(recipe.setup.players.map(({ team }) => team))],
    score: { ...parts.at(-1)?.score },
    seconds: Math.floor(steps / stepsPerSecond),
  };
}
