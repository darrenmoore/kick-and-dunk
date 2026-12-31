import ai from '../../content/config/ai.json';
import animation from '../../content/config/animation.json';
import arcade from '../../content/config/arcade.json';
import arenas from '../../content/config/arenas.json';
import audio from '../../content/config/audio.json';
import camera from '../../content/config/camera.json';
import characters from '../../content/config/characters.json';
import controls from '../../content/config/controls.json';
import difficulty from '../../content/config/difficulty.json';
import effects from '../../content/config/effects.json';
import ending from '../../content/config/ending.json';
import excitement from '../../content/config/excitement.json';
import game from '../../content/config/game.json';
import hud from '../../content/config/hud.json';
import matchTypes from '../../content/config/match-types.json';
import profiles from '../../content/config/profiles.json';
import showcase from '../../content/config/showcase.json';
import surprises from '../../content/config/surprises.json';
import teams from '../../content/config/teams.json';
import tour from '../../content/config/tour.json';
import training from '../../content/config/training.json';
import tricks from '../../content/config/tricks.json';
import voices from '../../content/config/voices.json';
import { createConfigStore } from '../core/config_store.ts';
import { moves } from './moves.ts';

const store = createConfigStore({ ai, animation, arcade, arenas, audio, camera, characters, controls, difficulty, effects, ending, excitement, game, hud, matchTypes, profiles, showcase, surprises, teams, tour, training, tricks, voices, moves });

/**
 * Reads a setting from content/config/: `cfg('game.player.runSpeed')`. The first part is the file.
 * Read it where it is used, not into a constant at the top of a file, or live tuning will not reach it.
 */
export const cfg = store.get;
export const setCfg = store.set;
export const resetCfg = store.reset;
