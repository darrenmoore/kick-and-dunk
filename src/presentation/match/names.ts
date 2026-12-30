import { type Camera, Group, MathUtils, Sprite, SpriteMaterial, Vector3 } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { team } from '../../content/lookup.ts';
import { vivid } from '../effects/shared/sparks.ts';
import { drawn } from '../scenery/shared/build.ts';
import { roomForNames, type Round, type Spot, type Taken, type Wish } from './name_room.ts';
import type { Watching } from './overhead.ts';

const PAPER = { width: 512, height: 96 };
const FONT = 'italic 900 68px "Exo 2", sans-serif';
const DARK = '#14162a';
/** Under the mark on a teammate, the call "Here!" and the names of people. */
const ORDER = 24;
/** Half as wide as somebody looks, for each metre of their height. */
const WIDE = 0.3;
/** The same for a head, and how much of somebody's height it is with the hair. */
const HEAD = { wide: 0.18, tall: 0.42 };
/** How high the call "Here!" is for its width. The mark of whom she would change to is smaller. */
const MARKED = 0.6;
const MARK = { half: 17, gap: 20 };

/** The name, with the mark that is under their feet in front of it: a square for her team and one on its corner for the others. */
function paintName(name: string, teamId: string, isFriend: boolean) {
  /** How much of the paper has something on it, from its middle. */
  let filled = 1;
  const map = drawn(PAPER.width, PAPER.height, () => {});
  const { image } = map;
  const pen = image instanceof HTMLCanvasElement ? image.getContext('2d') : null;
  function paint() {
    if (!pen) return;
    pen.clearRect(0, 0, PAPER.width, PAPER.height);
    Object.assign(pen, { font: FONT, textAlign: 'left', textBaseline: 'middle', lineJoin: 'round', strokeStyle: DARK, lineWidth: 16 });
    const before = MARK.half * 2 + MARK.gap;
    const most = PAPER.width - before - 24;
    const wide = Math.min(most, pen.measureText(name).width);
    const [left, middle] = [(PAPER.width - before - wide) / 2, PAPER.height / 2];
    filled = (before + wide + 18) / PAPER.width;
    pen.strokeText(name, left + before, middle + 2, most);
    pen.save();
    pen.translate(left + MARK.half, middle);
    if (!isFriend) pen.rotate(Math.PI / 4);
    pen.beginPath();
    pen.rect(-MARK.half, -MARK.half, MARK.half * 2, MARK.half * 2);
    pen.lineWidth = 16;
    pen.stroke();
    pen.fillStyle = `#${vivid(team(teamId).player.shirt).getHexString()}`;
    pen.fill();
    pen.restore();
    pen.fillStyle = '#ffffff';
    pen.fillText(name, left + before, middle + 2, most);
    map.needsUpdate = true;
  }
  paint();
  // The page may not have the font yet.
  void document.fonts.load(FONT).then(paint);
  return { map, get filled() { return filled; } };
}

/**
 * Small names over everybody whom the computer plays. They give way to everything else: they are not there when they would lie on a person, on what
 * a person has over their head, on a face or on each other, and they fade for a ball.
 */
export function createNames(characters: readonly Character[], { friends }: { friends: string | undefined }) {
  const all = characters.map(({ id, name, team: of, body }) => {
    const paper = paintName(name, of, of === friends);
    const material = new SpriteMaterial({ map: paper.map, depthTest: false, transparent: true, opacity: 0 });
    const sprite = new Sprite(material);
    sprite.renderOrder = ORDER;
    sprite.center.set(0.5, 0);
    sprite.visible = false;
    return { id, height: body.height, paper, sprite, solid: 0, isSeen: false, waited: 0 };
  });
  const heights = new Map(all.map(({ id, height }) => [id, height]));
  const object = new Group().add(...all.map(({ sprite }) => sprite));
  const seen = new Vector3();
  const at = new Vector3();

  function metre(of: Camera): number {
    return (of.projectionMatrix.elements[5] ?? 1) / -seen.copy(at).applyMatrix4(of.matrixWorldInverse).z;
  }
  function spot(place: Vector3, camera: Camera): Spot {
    const { x, y } = seen.copy(place).project(camera);
    return { x: (x * (camera.projectionMatrix.elements[5] ?? 1)) / (camera.projectionMatrix.elements[0] ?? 1), y };
  }

  return {
    object,
    /**
     * `playing` are the bodies that people have now, and `own` whom they began as: no small name there, because that name goes along when they change.
     * `marked` have something else over their head. `mayShow` is false while there is something better to look at.
     */
    draw({ headOf, playing, own, marked, holder, balls, mayShow }: {
      headOf(id: string): Vector3 | undefined;
      playing: readonly string[];
      own: readonly string[];
      marked: readonly (string | undefined)[];
      holder: string | undefined;
      balls: readonly Vector3[];
      mayShow: boolean;
    }, { camera, home }: Watching, seconds: number) {
      const { width, aboveHead, brightness, room, waitSeconds, fadeSeconds } = cfg('game.cues.otherNames');
      const { width: hers, faintest } = cfg('game.cues.nameTag');
      const fade = seconds / fadeSeconds;

      const taken: Taken[] = [];
      if (mayShow) {
        for (const id of playing) {
          const head = headOf(id);
          if (!head) continue;
          at.copy(head);
          const { x, y } = spot(at, camera);
          const [near, usual, tall] = [metre(camera), metre(home), heights.get(id) ?? 1];
          taken.push({ left: x - WIDE * tall * near, right: x + WIDE * tall * near, low: y - tall * near, high: y });
          taken.push({ left: x - (hers / 2) * usual, right: x + (hers / 2) * usual, low: y, high: y + hers * 0.55 * usual });
        }
        for (const id of marked) {
          const head = id === undefined ? undefined : headOf(id);
          if (!head) continue;
          at.copy(head);
          const { x, y } = spot(at, camera);
          const wide = cfg('game.cues.call.width') * metre(home);
          taken.push({ left: x - wide / 2, right: x + wide / 2, low: y, high: y + wide * MARKED });
        }
        for (const { id, height } of all) {
          const head = playing.includes(id) ? undefined : headOf(id);
          if (!head) continue;
          at.copy(head);
          const { x, y } = spot(at, camera);
          const near = metre(camera);
          taken.push({ of: id, left: x - HEAD.wide * height * near, right: x + HEAD.wide * height * near, low: y - HEAD.tall * height * near, high: y });
        }
      }
      const wishes: Wish[] = [];
      // Whoever has the ball is the one to know, and gets the room first. Then those who have it already, or two who run side by side would take turns.
      const first = ({ id, isSeen }: (typeof all)[number]) => (id === holder ? 2 : Number(isSeen));
      for (const each of [...all].sort((one, other) => first(other) - first(one))) {
        const { id, sprite, paper, isSeen } = each;
        const head = !mayShow || playing.includes(id) || own.includes(id) || marked.includes(id) ? undefined : headOf(id);
        // What is going away stays where that player is until it has gone.
        const where = head ?? (each.solid > 0 ? headOf(id) : undefined);
        if (!where) continue;
        sprite.position.copy(where).setY(where.y + aboveHead);
        at.copy(sprite.position);
        const usual = metre(home);
        const wide = width * (usual / metre(camera));
        sprite.scale.set(wide, (wide * PAPER.height) / PAPER.width, 1);
        if (!head) continue;
        const { x, y } = spot(at, camera);
        const half = (width * paper.filled * usual) / 2;
        wishes.push({ of: id, isSeen, left: x - half, right: x + half, low: y, high: y + (width * usual * PAPER.height) / PAPER.width });
      }
      const round = balls.map((ball): Round => ({ ...spot(at.copy(ball), camera), half: cfg('game.ball.radius') * metre(camera) }));
      at.set(0, 0, 0);
      const found = roomForNames(wishes, { taken, balls: round, more: room * metre(home) });
      for (const each of all) {
        const answer = found[wishes.findIndex(({ of }) => of === each.id)] ?? 'none';
        // In a crowd there is room for a moment again and again, and a name that blinks is worse than none.
        each.waited = answer === 'none' ? 0 : each.waited + seconds;
        each.isSeen = answer !== 'none' && (each.isSeen || each.waited >= waitSeconds);
        const wanted = !each.isSeen ? 0 : answer === 'clear' ? brightness : answer === 'faint' ? faintest : 0;
        each.solid = MathUtils.clamp(wanted, each.solid - fade, each.solid + fade);
        each.sprite.visible = each.solid > 0;
        each.sprite.material.opacity = each.solid;
      }
    },
    dispose() {
      for (const { paper, sprite } of all) {
        paper.map.dispose();
        sprite.material.dispose();
      }
    },
  };
}
