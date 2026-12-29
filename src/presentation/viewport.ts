import { type Material, type Mesh, type Object3D, PerspectiveCamera, Scene, Texture, WebGLRenderer, type WebGLRenderTarget } from 'three';
import { cfg } from '../content/config.ts';
import type { Quality } from './arena/piece.ts';
import { createKeepUp } from './keep_up.ts';
import { createSmoothEdges } from './smooth_edges.ts';

// After a stall, carry on from where we were instead of leaping ahead.
const LONGEST_FRAME_SECONDS = 0.1;

export interface Viewport {
  scene: Scene;
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  /** Low draws fewer dots and stretches them to fit, because every dot costs time. */
  setQuality(quality: Quality): void;
  /**
   * Gets the graphics card ready for everything in the scene, hidden things too: about two seconds of work that would
   * otherwise stop the game when each is first seen. Nothing is drawn meanwhile. Call it behind a loading picture.
   */
  prepare(): Promise<void>;
  /**
   * Gets the card ready for something that is not in the scene yet, while the picture goes on moving. Put it in once this has resolved, and it
   * holds nothing up. `into` is for something that is drawn into a picture of its own, such as a reflection, which takes other shaders.
   */
  warm(object: Object3D, into?: WebGLRenderTarget): Promise<void>;
  /** How many separate things the last picture took, shadows included. */
  drawCalls(): number;
  /** Stops drawing and takes the canvas away. What is in the scene is the caller's to free. */
  dispose(): void;
}

/**
 * A canvas that fills its container and draws while the tab is showing. The container needs a size of
 * its own. The canvas is see-through, so the page's CSS is the backdrop unless the scene has one.
 * With `keepsUp` it draws fewer dots by itself when the computer is too slow for all of them.
 */
export function createViewport(
  container: HTMLElement, onFrame: (seconds: number) => void, { keepsUp = false }: { keepsUp?: boolean } = {},
): Viewport {
  const renderer = new WebGLRenderer({ antialias: false, alpha: true });
  renderer.shadowMap.enabled = true;
  // Asking the graphics card what was wrong with each shader holds up the first picture for up to half a second.
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug');
  const smoothEdges = createSmoothEdges(renderer);
  let quality: Quality = 'high';
  let keepUp = createKeepUp();
  const setDots = () => renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg('game.pixelRatio')[quality]) * keepUp.share);
  setDots();
  const canvas = renderer.domElement;
  // Out of the flow, or the canvas would hold its container open and it could never shrink.
  canvas.style.position = 'absolute';
  container.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera();
  let calls = 0;
  let preparing = 0;
  let gone = false;

  function drawScene() {
    if (preparing || gone) return;
    renderer.render(scene, camera);
    calls = renderer.info.render.calls;
    smoothEdges.apply();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Resizing clears the canvas, which would flash until the next frame.
    drawScene();
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(container);

  let frame = 0;
  let last = 0;
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const seconds = (now - last) / 1000;
    last = now;
    if (preparing) return;
    if (keepsUp && seconds < LONGEST_FRAME_SECONDS) {
      const { share } = keepUp;
      keepUp.saw(seconds);
      if (keepUp.share !== share) setDots();
    }
    onFrame(Math.min(seconds, LONGEST_FRAME_SECONDS));
    drawScene();
  }
  function startOrStop() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  document.addEventListener('visibilitychange', startOrStop);
  startOrStop();

  return {
    scene, camera, canvas,
    setQuality(next) {
      quality = next;
      keepUp = createKeepUp();
      setDots();
    },
    async prepare() {
      preparing++;
      try {
        await renderer.compileAsync(scene, camera);
      } finally {
        preparing--;
      }
      if (gone) return;
      // Pictures and shapes are only sent to the card when they are drawn, so everything is, once.
      const hidden: Object3D[] = [];
      scene.traverse((each) => void (each.visible || hidden.push(each)));
      for (const each of hidden) each.visible = true;
      drawScene();
      for (const each of hidden) each.visible = false;
    },
    async warm(object, into) {
      if (gone) return;
      const pictures = new Set<Texture>();
      const note = (value: unknown) => void (value instanceof Texture && !('isRenderTargetTexture' in value && value.isRenderTargetTexture) && pictures.add(value));
      object.traverse((part) => {
        if (!('material' in part)) return;
        for (const material of [(part as Mesh).material].flat()) {
          Object.values(material).forEach(note);
          if ('uniforms' in material) for (const { value } of Object.values(material.uniforms as Record<string, { value: unknown }>)) note(value);
        }
      });
      for (const picture of pictures) renderer.initTexture(picture);
      // Not `compileAsync()`, which fails if a material is thrown away while it waits.
      const before = renderer.getRenderTarget();
      if (into) renderer.setRenderTarget(into);
      const materials = renderer.compile(object, camera, scene) as Set<Material>;
      if (into) renderer.setRenderTarget(before);
      const isReady = (material: Material) => {
        const { currentProgram } = renderer.properties.get(material) as { currentProgram?: { isReady(): boolean } };
        return currentProgram?.isReady() ?? true;
      };
      while (!gone && ![...materials].every(isReady)) await new Promise((done) => requestAnimationFrame(done));
    },
    drawCalls: () => calls,
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', startOrStop);
      sizes.disconnect();
      canvas.remove();
      smoothEdges.dispose();
      renderer.dispose();
      // Browsers allow only a few 3D canvases, and are slow to notice that one is finished with.
      renderer.forceContextLoss();
    },
  };
}
