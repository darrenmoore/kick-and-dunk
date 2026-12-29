import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';

const WIDTH = 512;
const HEIGHT = WIDTH / 2;

const GOLDEN = (1 + Math.sqrt(5)) / 2;
/** How far the two kinds of patch are from the middle of a ball sewn from them. The black ones stick out further. */
const BLACK = 2.327;
const WHITE = 2.267;
const SEAM = 0.012;

/** Every way of pointing at a corner like (0, ±a, ±b), turned round all three axes. */
const corners = (a: number, b: number) => [-a, a].flatMap((y) => [-b, b].flatMap((z) => [
  new Vector3(0, y, z), new Vector3(y, z, 0), new Vector3(z, 0, y),
]));

function patches() {
  const cube = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x, y, z))));
  return [
    ...corners(1, GOLDEN).map((middle) => ({ middle: middle.normalize(), out: BLACK, black: true })),
    ...[...cube, ...corners(GOLDEN, 1 / GOLDEN)].map((middle) => ({ middle: middle.normalize(), out: WHITE, black: false })),
  ];
}

/** The classic ball: twelve black patches, twenty white ones and the seams between them, wrapped round a sphere. */
export function footballPicture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the ball');
  const picture = pen.createImageData(WIDTH, HEIGHT);
  const all = patches();
  const at = new Vector3();
  for (let y = 0; y < HEIGHT; y++) {
    const down = ((y + 0.5) / HEIGHT) * Math.PI;
    for (let x = 0; x < WIDTH; x++) {
      const round = (x / WIDTH) * Math.PI * 2;
      at.set(-Math.cos(round) * Math.sin(down), Math.cos(down), Math.sin(round) * Math.sin(down));
      let most = 0;
      let second = 0;
      let black = false;
      for (const patch of all) {
        const near = at.dot(patch.middle) / patch.out;
        if (near > most) {
          second = most;
          most = near;
          black = patch.black;
        } else if (near > second) second = near;
      }
      const seam = most - second < SEAM / 2;
      const [r, g, b] = black ? [34, 30, 52] : seam ? [150, 150, 172] : [255, 255, 255];
      picture.data.set([r, g, b, 255], (y * WIDTH + x) * 4);
    }
  }
  pen.putImageData(picture, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
