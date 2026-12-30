import { mirrored } from '../library/mirrored.ts';

export default mirrored(`
  <path class="d" d="M-.5-10C22-10 40 14 36 34 33 50 14 48-.5 45Z" />
  <ellipse class="d" cx="17" cy="-34" rx="14" ry="20" /><ellipse class="d" cx="42" cy="-8" rx="13" ry="18" />
  <path class="a" d="M-.5-3C18-3 33 17 30 31 27 42 13 41-.5 38Z" />
  <ellipse class="a" cx="17" cy="-34" rx="8" ry="14" /><ellipse class="a" cx="42" cy="-8" rx="7" ry="12" />
  <path class="b" d="M-.5 3C10 3 18 12 20 20 12 14 6 13-.5 13Z" />
`);
