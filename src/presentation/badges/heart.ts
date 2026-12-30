import { mirrored } from '../library/mirrored.ts';

export default mirrored(`
  <path class="d" d="M-.5-32C8-54 54-54 54-14 54 16 20 40-.5 56Z" />
  <path class="a" d="M-.5-22C9-46 47-45 47-14 47 12 18 34-.5 48Z" />
  <path class="c" d="M47-14C47 12 18 34-.5 48V36C16 24 36 8 47-14Z" />
`, '<path class="b" d="M-34-14C-34-26-26-31-18-31-24-26-26-20-26-10Z" />');
