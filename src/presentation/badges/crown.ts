import { mirrored } from '../library/mirrored.ts';

export default mirrored(`
  <path class="d" d="M-.5-52 9-46 9-38 25-10 38-31A8 8 0 1 1 52-28L42 42H-.5Z" />
  <path class="a" d="M-.5-34 24 2 43-22 36 36H-.5Z" />
  <path class="c" d="M39 14 36 36H-.5V20H37Z" />
  <path class="b" d="M-.5-34 10-19-.5 8Z" />
  <path class="gold" d="M22 22 28 28 22 34 16 28Z" />
`, '<circle class="gold" cy="-44" r="7" /><path class="tongue" d="M0 20 8 28 0 36-8 28Z" />');
