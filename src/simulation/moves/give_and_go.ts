import type { Rule } from './rule.ts';

/** Give and Go: whoever has just got her pass sends it straight back, to where she is running. It counts when she has it again. */
export const giveAndGo: Rule = ({ ask, worked }) => ({ act: () => ask(worked) });
