import { drawn } from '../../scenery/shared/build.ts';

/** An orange ball with its black lines, wrapped round a sphere as footballPicture() is. */
export const basketballPicture = () => drawn(512, 256, (pen) => {
  pen.fillStyle = '#ff8a2b';
  pen.fillRect(0, 0, 512, 256);
  pen.strokeStyle = '#3a1a2c';
  pen.lineWidth = 9;
  const line = (points: readonly (readonly [number, number])[]) => {
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.stroke();
  };
  line([[0, 128], [512, 128]]);
  for (const x of [0, 256, 512]) line([[x, 0], [x, 256]]);
  // And one closed loop on each side, higher than it is wide. Worked out on the ball: drawn flat, it would have corners near the top.
  for (const middle of [128, 384]) {
    line(Array.from({ length: 73 }, (_, i) => {
      const round = (i / 72) * Math.PI * 2;
      const wide = 0.8 + 0.42 * Math.sin(round) ** 2;
      const east = Math.atan2(Math.sin(wide) * Math.cos(round), Math.cos(wide));
      const north = Math.asin(Math.sin(wide) * Math.sin(round));
      return [middle + (east / Math.PI) * 256, 128 - (north / Math.PI) * 256] as const;
    }));
  }
});
