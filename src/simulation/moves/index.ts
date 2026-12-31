import { blast } from './blast.ts';
import { dunk } from './dunk.ts';
import { head } from './head.ts';
import { jumpShot } from './jump_shot.ts';
import { fake } from './fake.ts';
import { giveAndGo } from './give_and_go.ts';
import { lob } from './lob.ts';
import { over } from './over.ts';
import { round } from './round.ts';
import type { Rule } from './rule.ts';
import { runOnto } from './run_onto.ts';
import { slamIn } from './slam_in.ts';
import { slide } from './slide.ts';
import { volley } from './volley.ts';

/** Everything that a move can do, by the word in its file. */
export const rules: Readonly<Record<string, Rule>> = {
  'run-onto': runOnto, over, round, slide, head, volley, dunk, 'jump-shot': jumpShot, blast,
  'give-and-go': giveAndGo, 'slam-in': slamIn, fake, lob,
};
export const ruleCalled = (id: string): Rule | undefined => (Object.hasOwn(rules, id) ? rules[id] : undefined);
