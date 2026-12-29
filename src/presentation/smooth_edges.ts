import {
  FramebufferTexture, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
  Vector2, type WebGLRenderer,
} from 'three';

/**
 * Takes the jagged steps off edges once the picture is drawn. The browser's own way (`antialias`) works out every
 * edge four times over, which took a third of each frame on a built-in graphics chip. This looks for places where light
 * and dark meet and blends only those, along the edge. It is the well-known method called FXAA, in its small form.
 */
export function createSmoothEdges(renderer: WebGLRenderer) {
  const uniforms = { picture: { value: null as FramebufferTexture | null }, oneDot: { value: new Vector2() } };
  const material = new ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 at;
      void main() {
        at = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D picture;
      uniform vec2 oneDot;
      varying vec2 at;
      const vec3 EYE = vec3(0.299, 0.587, 0.114);
      vec4 look(vec2 off) { return textureLod(picture, at + off * oneDot, 0.0); }
      float bright(vec4 c) { return c.r * EYE.r + c.g * EYE.g + c.b * EYE.b; }
      void main() {
        vec4 here = look(vec2(0.0));
        float m = bright(here);
        float nw = bright(look(vec2(-1.0, 1.0))), ne = bright(look(vec2(1.0, 1.0)));
        float sw = bright(look(vec2(-1.0, -1.0))), se = bright(look(vec2(1.0, -1.0)));
        float least = min(m, min(min(nw, ne), min(sw, se)));
        float most = max(m, max(max(nw, ne), max(sw, se)));
        gl_FragColor = here;
        if (most - least < max(0.04, most * 0.12)) return;

        // Along the edge, which is across the way the light changes.
        vec2 way = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
        float soften = max((nw + ne + sw + se) * 0.03125, 0.0078125);
        way = clamp(way / (min(abs(way.x), abs(way.y)) + soften), -8.0, 8.0);
        vec4 near = 0.5 * (look(way * -0.16667) + look(way * 0.16667));
        vec4 wide = near * 0.5 + 0.25 * (look(way * -0.5) + look(way * 0.5));
        float mixed = bright(wide);
        // Too far along: it picked up something that is not part of this edge.
        gl_FragColor = mixed < least || mixed > most ? near : wide;
      }`,
  });
  const scene = new Scene();
  scene.add(new Mesh(new PlaneGeometry(2, 2), material));
  const camera = new OrthographicCamera();
  const size = new Vector2();

  function pictureOf({ x, y }: Vector2): FramebufferTexture {
    const old = uniforms.picture.value;
    if (old && old.image.width === x && old.image.height === y) return old;
    old?.dispose();
    const picture = new FramebufferTexture(x, y);
    picture.minFilter = picture.magFilter = LinearFilter;
    uniforms.picture.value = picture;
    uniforms.oneDot.value.set(1 / x, 1 / y);
    return picture;
  }

  return {
    /** Call it straight after drawing the scene on the canvas. */
    apply(): void {
      renderer.copyFramebufferToTexture(pictureOf(renderer.getDrawingBufferSize(size)));
      const { autoClear } = renderer;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
    },
    dispose(): void {
      uniforms.picture.value?.dispose();
      material.dispose();
    },
  };
}
