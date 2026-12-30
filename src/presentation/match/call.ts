import { type Camera, Sprite, SpriteMaterial, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import { bestMate } from '../../simulation/ai/team.ts';
import type { MatchState, PlayerState } from '../../simulation/types.ts';
import { isCalm } from '../library/lettering.ts';
import { drawn } from '../scenery/shared/build.ts';

const PAPER = { width: 360, height: 200 };
const FONT = 'italic 900 88px "Exo 2", sans-serif';
/** Under the names of people. */
const ORDER = 27;
const POPS_SECONDS = 0.15;

/** A speech bubble with a point at the bottom. */
function paint(pen: CanvasRenderingContext2D, word: string, top: number) {
  const { width, height } = PAPER;
  pen.save();
  pen.translate(0, top);
  pen.lineJoin = 'round';
  pen.beginPath();
  pen.roundRect(14, 14, width - 28, height - 66, 48);
  pen.moveTo(width / 2 - 30, height - 56);
  pen.lineTo(width / 2, height - 12);
  pen.lineTo(width / 2 + 30, height - 56);
  pen.lineWidth = 16;
  pen.strokeStyle = '#14162a';
  pen.stroke();
  pen.fillStyle = '#ffffff';
  pen.fill();
  pen.font = FONT;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#14162a';
  pen.fillText(word, width / 2, 84, width - 64);
  pen.restore();
}

/**
 * While a person has the ball, a teammate of the computer who is free calls for it now and then. It is the one whom the computer would
 * pass to itself, so a ball played there does arrive.
 */
export function createCall({ people }: { people: () => readonly string[] }) {
  const { words } = cfg('game.cues.call');
  const map = drawn(PAPER.width, PAPER.height * words.length, () => {});
  map.repeat.set(1, 1 / words.length);
  const { image } = map;
  const pen = image instanceof HTMLCanvasElement ? image.getContext('2d') : null;
  const paintAll = () => {
    pen?.clearRect(0, 0, PAPER.width, PAPER.height * words.length);
    if (pen) words.forEach((word, i) => paint(pen, word, i * PAPER.height));
    map.needsUpdate = true;
  };
  paintAll();
  // The page may not have the font yet.
  void document.fonts.load(FONT).then(paintAll);
  const material = new SpriteMaterial({ map, depthTest: false, transparent: true });
  const sprite = new Sprite(material);
  sprite.renderOrder = ORDER;
  sprite.center.set(0.5, 0);
  sprite.visible = false;

  let caller: string | null = null;
  let age = 0;
  let rest = 0;
  let had = 0;
  let turn = 0;
  const seen = new Vector3();

  function freeMate({ players }: MatchState, her: PlayerState, attacks: number): PlayerState | undefined {
    return bestMate({
      from: her.position,
      mates: players.filter(({ id, team }) => team === her.team && id !== her.id && !people().includes(id)),
      foes: players.filter(({ team }) => team !== her.team),
      direction: attacks,
    });
  }

  return {
    object: sprite,
    /** Who is calling now. */
    get caller(): string | undefined { return caller ?? undefined; },
    /** `headOf` is the top of somebody's head, and `towards` which way their goal is: 1 or -1. */
    draw(now: MatchState, seconds: number, { camera, home, headOf, towards }: {
      camera: Camera; home: Camera; headOf(id: string): Vector3 | undefined; towards(team: string): number;
    }) {
      const { afterSeconds, seconds: lasts, restSeconds, width } = cfg('game.cues.call');
      const her = now.players.find(({ id, ball }) => ball !== null && people().includes(id));
      had = her ? had + seconds : 0;
      rest -= seconds;
      if (!caller && her && had > afterSeconds && rest <= 0) {
        caller = freeMate(now, her, towards(her.team))?.id ?? null;
        age = 0;
        if (caller) map.offset.set(0, 1 - ((turn++ % words.length) + 1) / words.length);
      }
      // Without the ball there is nothing to call for.
      if (caller && (!her || age > lasts)) {
        caller = null;
        rest = restSeconds;
      }
      const head = caller ? headOf(caller) : undefined;
      sprite.visible = head !== undefined;
      if (!head) return;
      age += seconds;
      sprite.position.copy(head);
      sprite.position.y += 0.08;
      const metre = (of: Camera) => (of.projectionMatrix.elements[5] ?? 1) / -seen.copy(sprite.position).applyMatrix4(of.matrixWorldInverse).z;
      const pops = isCalm() ? 1 : Math.min(1, age / POPS_SECONDS);
      const wide = width * pops * (metre(home) / metre(camera));
      sprite.scale.set(wide, (wide * PAPER.height) / PAPER.width, 1);
    },
    dispose() {
      map.dispose();
      material.dispose();
    },
  };
}
