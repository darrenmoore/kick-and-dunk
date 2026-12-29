import { Float32BufferAttribute, MathUtils, Mesh, type Object3D, type PerspectiveCamera, SphereGeometry, Vector3 } from 'three';
import type { Arena } from '../content/arena.ts';
import type { Character } from '../content/character.ts';
import { cfg } from '../content/config.ts';
import { createRandom } from '../core/random.ts';
import { createAnimator } from './animation/animator.ts';
import { type Clip, type ClipId, clips } from './animation/clips.ts';
import { disposeAll } from './arena/dispose.ts';
import { createArenaModel } from './arena/model.ts';
import type { Quality } from './arena/piece.ts';
import { type FaceId, USUAL_FACE } from './characters/faces.ts';
import { setRim, takeMaterials } from './characters/materials.ts';
import { createCharacterModel } from './characters/model.ts';
import type { EffectLook } from './library/effect.ts';
import { createEffectPlayer } from './library/effect_player.ts';
import { isCalm } from './library/lettering.ts';
import { addLights } from './lighting.ts';
import { footballPicture } from './match/football.ts';
import { createNeonGoals } from './showcase_neon.ts';
import { createShine } from './showcase_shine.ts';
import { createViewport } from './viewport.ts';

interface Spot { x: number; y: number; z: number }

export interface CastMember {
  character: Character;
  /** What they do for as long as nothing else is asked of them. */
  clip: ClipId;
  face?: FaceId;
  /** Metres from the middle of the pitch; +z is nearer the camera. */
  at: { x: number; z: number };
  /** Radians. 0 faces the camera, and more turns to the right of the picture. */
  turn: number;
  /** Something they do for a moment, every now and then. */
  trick?: ClipId;
}

/** What the camera sees. `fieldOfView` is for a 16:9 picture. */
export interface View { position: Readonly<Spot>; target: Readonly<Spot>; fieldOfView: number }

/** Somebody an effect stays with: their feet, or their hands, so that they can hold it. */
export interface Follow { who: string; by: 'feet' | 'hands' | 'leftHand' | 'rightHand' }

export interface ShowcaseSetup {
  arena: Arena;
  quality: Quality;
  cast: readonly CastMember[];
  camera: View;
  /** How wet the floor is, from 0 to 1. In the sun it would be white with light. */
  shine?: number;
  /** The camera that scenery far away is hung for, when the usual one does not suit an arena. */
  skyFrom?: Arena['camera'];
  /** Before each picture, with the seconds since the last one: the moment to move somebody or the camera. */
  onFrame?(seconds: number): void;
}

/** The screen shape the camera's numbers are chosen for. A narrower one sees more above and below instead of less beside. */
const DESIGNED_FOR = 16 / 9;

/**
 * The same arena, set up like a stage: short, so that both goals are in the picture. Scenery far away is painted small
 * just behind the fence for the game's high camera (scenery/shared/backdrop.ts), so it is told about another camera, which
 * hangs it where a low one needs it.
 */
function asStage(arena: Arena, skyFrom: Arena['camera'] = cfg('showcase.stage.skyFrom')): Arena {
  const { length, width, hoopHeight } = cfg('showcase.stage');
  const closer = length / arena.pitch.length;
  return {
    ...arena,
    pitch: { ...arena.pitch, length, width },
    hoop: { ...arena.hoop, height: hoopHeight },
    camera: skyFrom,
    scenery: arena.scenery.map((item) => ({ ...item, places: item.places.map((place) => ({ ...place, x: place.x * closer })) })),
  };
}

/** One picture for all the balls of a scene, because painting it takes longer than making a player. */
function createBalls() {
  const picture = footballPicture();
  const materials = takeMaterials(picture);
  const geometry = new SphereGeometry(cfg('showcase.ballRadius'), 32, 20);
  const { count } = geometry.getAttribute('position');
  geometry.setAttribute('color', new Float32BufferAttribute(new Array<number>(count * 3).fill(1), 3));
  return {
    make() {
      const ball = new Mesh(geometry, materials.toon);
      ball.castShadow = true;
      ball.add(new Mesh(geometry, materials.outline));
      return ball;
    },
    dispose() {
      materials.release();
      picture.dispose();
      geometry.dispose();
    },
  };
}

const next = new Vector3();
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

/**
 * Players posing on a real arena, close up, with nothing at stake: the title screen, and winning and losing.
 * It draws into `container` until disposed of. Build it, wait for `ready`, and only then show the container: players are
 * made one at a time, so that the page never stops answering.
 */
export function createShowcase(container: HTMLElement, { arena, quality, cast, camera: first, shine: wet = 1, skyFrom, onFrame }: ShowcaseSetup) {
  let view = first;
  // Looks only, so any seed will do.
  const random = createRandom(7);
  const between = ({ from, to }: { from: number; to: number }) => from + random() * (to - from);

  const viewport = createViewport(container, drawFrame, { keepsUp: true });
  viewport.setQuality(quality);
  const { scene, camera } = viewport;
  const stage = asStage(arena, skyFrom);
  const { sky, sun, sunFrom } = cfg('showcase.light');
  const litFor = ({ light }: Arena) => ({ ...light, skyStrength: light.skyStrength * sky, sunStrength: light.sunStrength * sun, sunFrom });
  const setLight = addLights(scene, litFor(arena), 8);
  let ground = createArenaModel(stage, quality);
  /** Arenas that are still there, the one seen last at the end, so that going back to one takes no time. */
  let grounds = [{ id: arena.id, model: ground }];
  let shine = wet > 0 ? createShine(quality, wet) : undefined;
  let goals = createNeonGoals(stage);
  scene.add(ground.object, goals);
  if (shine) scene.add(shine);
  const effects = createEffectPlayer(scene, quality);
  const balls = createBalls();

  function createPoser({ character, clip, face = USUAL_FACE, at, turn, trick }: CastMember) {
    const model = createCharacterModel(character);
    const { height } = character.body;
    model.root.position.set(at.x, 0, at.z);
    model.root.rotation.y = turn;
    const animator = createAnimator(model.setPose);
    animator.play(clip);
    // Or two with the same pose would move like one.
    animator.seek(random());
    const ball = balls.make();
    model.root.add(ball);
    let showing: FaceId = face;
    let toBlink = between(cfg('showcase.blinkEvery'));
    let toTrick = between(cfg('showcase.trickEvery'));
    /** What the ball was last doing, and how long it still has to get from there to what it does now. */
    let ballIn: ClipId | undefined;
    let toArrive = 0;
    scene.add(model.root);

    return {
      character,
      root: model.root,
      joints: model.joints,
      play(id: ClipId) {
        animator.play(id);
        if (clips[id].loop) clip = id;
      },
      setFace(id: FaceId) {
        showing = id;
        model.setFace(id);
      },
      update(seconds: number) {
        toTrick -= seconds;
        if (trick && toTrick < 0 && !isCalm()) {
          const starts = animator.current === clip;
          if (starts || animator.current === trick) animator.play(starts ? trick : clip);
          toTrick = starts ? cfg('showcase.trickSeconds') : between(cfg('showcase.trickEvery'));
        }
        if (animator.finished) animator.play(clip);
        animator.update(seconds);

        toBlink -= seconds;
        const blinks = showing === USUAL_FACE && toBlink < 0 && toBlink > -cfg('showcase.blinkSeconds');
        model.setFace(blinks ? 'blink' : showing);
        if (toBlink < -cfg('showcase.blinkSeconds')) toBlink = between(cfg('showcase.blinkEvery'));

        const { ball: path }: Clip = clips[animator.current];
        ball.visible = path !== undefined;
        if (path) {
          const [x, y, z] = path(animator.share, cfg('showcase.ballRadius') / height);
          const { position, rotation } = ball;
          const from = position.z;
          if (ballIn && ballIn !== animator.current) toArrive = cfg('showcase.ballSeconds');
          next.set(x, y, z).multiplyScalar(height);
          position.lerp(next, toArrive > seconds ? seconds / toArrive : 1);
          toArrive -= seconds;
          // Rolls the way it goes.
          rotation.x += (position.z - from) / cfg('showcase.ballRadius');
        }
        ballIn = path && animator.current;
      },
      dispose() {
        model.dispose();
      },
    };
  }
  type Poser = ReturnType<typeof createPoser>;
  let posers: Poser[] = [];
  /** Goes up with every arena that is asked for, so that only the last one turns up. */
  let arenaNumber = 0;
  let held: { effect: ReturnType<typeof effects.play>; by: Follow['by']; poser: Poser; at: Spot }[] = [];
  let gone = false;

  // Drawing half a picture that nobody sees would take most of the time.
  scene.visible = false;
  const ready = (async () => {
    for (const member of cast) {
      await nextFrame();
      if (gone) return;
      posers.push(createPoser(member));
      setRim(cfg('showcase.rim'));
    }
    scene.visible = true;
    if (shine) await viewport.warm(scene, shine.getRenderTarget());
    await viewport.prepare();
    await nextFrame();
  })();

  let age = 0;
  function aim(target: PerspectiveCamera) {
    const { across, up, seconds } = cfg('showcase.drift');
    const swing = isCalm() ? 0 : (age / seconds) * Math.PI * 2;
    const slope = Math.tan(MathUtils.degToRad(view.fieldOfView) / 2) * Math.max(1, DESIGNED_FOR / target.aspect);
    target.fov = MathUtils.radToDeg(Math.atan(slope)) * 2;
    // Nothing comes nearer, and the further out this is, the less close things flicker into each other.
    target.near = 1;
    target.far = 1000;
    target.position.set(view.position.x + Math.sin(swing) * across, view.position.y + Math.sin(swing * 1.7) * up, view.position.z);
    target.lookAt(view.target.x, view.target.y, view.target.z);
    target.updateProjectionMatrix();
  }

  /** Takes what somebody holds to where they have it now. */
  function carry({ effect, by, poser: { root, joints, character }, at }: (typeof held)[number]) {
    const { position } = effect.object;
    if (by === 'feet') position.copy(root.position);
    else {
      root.updateMatrixWorld(true);
      const fist = cfg('characters.proportions.forearm') * character.body.height;
      const hand = (elbow: Object3D) => elbow.localToWorld(next.set(0, -fist, 0));
      if (by === 'hands') position.copy(hand(joints.leftElbow)).lerp(hand(joints.rightElbow), 0.5);
      else position.copy(hand(by === 'leftHand' ? joints.leftElbow : joints.rightElbow));
    }
    position.x += at.x;
    position.y += at.y;
    position.z += at.z;
  }

  function drawFrame(seconds: number) {
    age += seconds;
    onFrame?.(seconds);
    for (const poser of posers) poser.update(seconds);
    ground.update(seconds);
    effects.update(seconds);
    held = held.filter(({ effect }) => effect.playing);
    held.forEach(carry);
    aim(camera);
  }

  const chosen = (who?: string) => (who === undefined ? posers : posers.filter(({ character }) => character.id === who));

  return {
    /** Everybody is there and has been drawn. */
    ready,
    /** Starts a clip, for one player or for everybody. One that ends goes back to what they were doing before. */
    play(clip: ClipId, who?: string) {
      for (const poser of chosen(who)) poser.play(clip);
    },
    setFace(face: FaceId, who?: string) {
      for (const poser of chosen(who)) poser.setFace(face);
    },
    /** Sets off an effect by name, such as `goal-confetti`. */
    effect(id: string, at: Spot, look: EffectLook, follow?: Follow) {
      const effect = effects.play(id, at, look);
      const poser = follow && posers.find(({ character }) => character.id === follow.who);
      if (poser) held.push({ effect, by: follow.by, poser, at });
    },
    /** Puts somebody somewhere else, in the air too. What is left out stays as it is. */
    place(who: string, { x, y, z, turn }: Partial<Spot & { turn: number }>) {
      for (const { root } of chosen(who)) {
        root.position.set(x ?? root.position.x, y ?? root.position.y, z ?? root.position.z);
        root.rotation.y = turn ?? root.rotation.y;
      }
    },
    /** Points the camera somewhere else. It still drifts a little by itself. */
    look(from: View) { view = from; },
    /** Brings somebody on in the middle of it all, instead of whoever has the same id. */
    arrive(member: CastMember) {
      this.leave(member.character.id);
      posers.push(createPoser(member));
      setRim(cfg('showcase.rim'));
    },
    leave(who: string) {
      const [going, staying] = [posers.filter(({ character }) => character.id === who), posers.filter(({ character }) => character.id !== who)];
      posers = staying;
      for (const poser of going) poser.dispose();
    },
    /**
     * Goes somewhere else without stopping for a moment: it is made a piece at a time, and seen once all of it is there, and not before `from`.
     * Answers whether it came, because only the last one that was asked for does.
     */
    async goTo(next: Arena, { shine: nextWet = 1, from }: { shine?: number; from?: Promise<unknown> } = {}): Promise<boolean> {
      const number = ++arenaNumber;
      const isWanted = () => !gone && number === arenaNumber;
      const nextStage = asStage(next, skyFrom);
      const nextShine = nextWet > 0 ? createShine(quality, nextWet) : undefined;
      const reflected = nextShine?.getRenderTarget();
      const warm = async (object: Object3D) => {
        await viewport.warm(object);
        if (reflected) await viewport.warm(object, reflected);
      };
      const model = grounds.find(({ id }) => id === next.id)?.model ?? createArenaModel(undefined, quality);
      const made = await model.makeReady(nextStage, quality, { warm, isWanted });
      if (nextShine && made) await Promise.all([viewport.warm(nextShine), shine ? undefined : viewport.warm(scene, reflected)]);
      await from;
      if (!made || !isWanted()) {
        made?.drop();
        nextShine?.dispose();
        nextShine?.geometry.dispose();
        return false;
      }
      made.show();
      ground.object.removeFromParent();
      ground = model;
      scene.add(ground.object);
      grounds = [...grounds.filter(({ id }) => id !== next.id), { id: next.id, model }];
      for (const old of grounds.splice(0, grounds.length - cfg('showcase.arenasKept'))) old.model.dispose();
      setLight(litFor(next), 8);
      disposeAll(goals);
      goals = createNeonGoals(nextStage);
      shine?.removeFromParent();
      shine?.dispose();
      shine?.geometry.dispose();
      shine = nextShine;
      scene.add(goals);
      if (shine) scene.add(shine);
      return true;
    },
    /** Makes `many` of an effect before `ready`, so that none has to be made while somebody is watching. */
    makeReady(id: string, many: number) {
      for (let i = 0; i < many; i++) effects.play(id, { x: 0, y: 0, z: 0 }, { color: '#ffffff', strength: 0 });
      effects.stop();
    },
    /** The net, the board and the crowd at one end, as when somebody scores there. */
    onScore: (side: 'left' | 'right') => ground.onScore(side),
    dispose() {
      gone = true;
      for (const poser of posers) poser.dispose();
      balls.dispose();
      effects.dispose();
      for (const { model } of grounds) model.dispose();
      disposeAll(goals);
      shine?.dispose();
      shine?.geometry.dispose();
      viewport.dispose();
    },
  };
}
export type Showcase = ReturnType<typeof createShowcase>;
