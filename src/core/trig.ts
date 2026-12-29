// Browsers and Node round Math.sin, Math.cos and Math.atan2 differently in the last digit, and every bounce makes the
// difference bigger, until it can be another match. So the simulation uses these. They only add, multiply, divide and take
// square roots, which come out the same everywhere.

const TURN = Math.PI * 2;
const QUARTER = Math.PI / 2;

export function sin(angle: number): number {
  let x = angle - Math.round(angle / TURN) * TURN;
  if (Math.abs(x) > QUARTER) x = Math.sign(x) * Math.PI - x;
  let term = x;
  let sum = x;
  for (let n = 2; n < 20; n += 2) {
    term *= (-x * x) / (n * (n + 1));
    sum += term;
  }
  return sum;
}

export const cos = (angle: number) => sin(angle + QUARTER);

export function atan2(y: number, x: number): number {
  const [long, short] = [Math.max(Math.abs(x), Math.abs(y)), Math.min(Math.abs(x), Math.abs(y))];
  if (long === 0) return 0;
  // Halving the angle twice makes it small, and the sum below is only quick for small ones.
  const half = (slope: number) => slope / (1 + Math.sqrt(1 + slope * slope));
  const slope = half(half(short / long));
  let power = slope;
  let sum = slope;
  for (let n = 3; n < 24; n += 2) {
    power *= -slope * slope;
    sum += power / n;
  }
  let angle = sum * 4;
  if (Math.abs(y) > Math.abs(x)) angle = QUARTER - angle;
  if (x < 0) angle = Math.PI - angle;
  return y < 0 ? -angle : angle;
}
