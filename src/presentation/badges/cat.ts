import { mirrored } from '../library/mirrored.ts';

export default mirrored(`
  <path class="d" d="M-.5-33 14-33 40-55 46-16 50 8 41 33 20 48-.5 51Z" />
  <path class="a" d="M-.5-27 16-27 36-45 40-14 44 8 36 29 18 42-.5 45Z" />
  <path class="c" d="M21-28 33-38 35-18Z" />
  <path class="b" d="M-.5-27 7-27 4-8-.5-4Z" />
  <path class="w" d="M-.5 13 12 14 24 24 15 36-.5 40Z" />
  <path class="d" d="M8-6 22-14 34-6 24 8 13 6Z" />
  <path class="eye" d="M12-5 22-10 30-5 23 4 15 3Z" />
  <path class="d" d="M19-10 23-10 23 4 19 4Z" />
  <path class="d" d="M28 18 50 13 50 16 29 22ZM28 26 48 29 47 32 28 29Z" />
`, '<path class="d" d="M-8 12H8L2 20V27H-2V20Z" /><path class="tongue" d="M-5 28Q0 25 5 28L0 36Z" />');
