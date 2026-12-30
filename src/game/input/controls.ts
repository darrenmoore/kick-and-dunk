import { cfg } from '../../content/config.ts';
import { apart, type Bindings, changesFrom, rebindApart } from '../../core/input.ts';
import { type ChoiceStore, createChoice, type Presets } from './choice.ts';
import { buttonName, keyName } from './names.ts';
import type { Seat } from './seats.ts';

export type Side = 'left' | 'right';
const across = (side: Side): Side => (side === 'left' ? 'right' : 'left');

/** Added to where the controls of each person are kept. The first has none, because those are from before there were two. */
const PERSONS = ['', '.2'] as const;

const isKey = (value: unknown): value is string => typeof value === 'string' && keyName(value) !== undefined;
const presetsOn = (side: Side): Presets<string> => Object.fromEntries(Object.entries(cfg('controls.sharedKeyboard')).filter(([, preset]) => preset.side === side));

const oneSide = (person: string, side: Side) => createChoice<string>(`kick-and-dunk.keyboard-${side}${person}`, {
  presets: () => presetsOn(side),
  usual: () => Object.keys(presetsOn(side))[0] ?? side,
  nameOf: keyName,
  isKey,
});
const presetOf = (store: ChoiceStore<string>): Bindings<string> => store.presets()[store.preset()]!.bindings;

/** What each person has chosen, for every way there is to play: a whole keyboard, either half of one, and a gamepad. */
export function createControls() {
  const own = PERSONS.map((person) => ({
    keyboard: createChoice<string>(`kick-and-dunk.keyboard${person}`, {
      presets: () => cfg('controls.keyboard'),
      usual: () => cfg('controls.defaultKeyboard'),
      nameOf: keyName,
      isKey,
    }),
    left: oneSide(person, 'left'),
    right: oneSide(person, 'right'),
    gamepad: createChoice<number>(`kick-and-dunk.gamepad${person}`, {
      presets: () => cfg('controls.gamepad'),
      usual: () => cfg('controls.defaultGamepad'),
      nameOf: (button) => buttonName(button),
      isKey: (value): value is number => typeof value === 'number' && buttonName(value) !== undefined,
    }),
  }));
  type Own = (typeof own)[number];

  /** A half that knows of the other one, so that no key ever does something for both. If what was kept clashes, the second one gives way. */
  function half(mine: ChoiceStore<string>, theirs: ChoiceStore<string>, isFirst: boolean): ChoiceStore<string> {
    let from: readonly Bindings<string>[] = [];
    let both = { mine: mine.bindings(), theirs: theirs.bindings() };
    function now() {
      const [me, them] = [mine.bindings(), theirs.bindings()];
      if (from[0] === me && from[1] === them) return both;
      from = [me, them];
      const presets = { mine: presetOf(mine), theirs: presetOf(theirs) };
      both = isFirst ? { mine: me, theirs: apart(them, me, [presets.theirs, presets.mine]) } : { mine: apart(me, them, [presets.mine, presets.theirs]), theirs: them };
      return both;
    }
    /** Whatever I have after this, the other one gives way to. */
    function mineFirst(change: () => void) {
      const { theirs: before } = now();
      change();
      theirs.set(apart(before, mine.bindings(), [presetOf(theirs), presetOf(mine)]));
    }
    return {
      ...mine,
      bindings: () => now().mine,
      isChanged: () => Object.keys(changesFrom(presetOf(mine), now().mine)).length > 0,
      change(action, key) {
        const next = rebindApart(now().mine, now().theirs, action, key);
        mine.set(next.mine);
        theirs.set(next.theirs);
      },
      pick: (id) => mineFirst(() => mine.pick(id)),
      putBack: () => mineFirst(mine.putBack),
    };
  }
  const halfOf = (me: Own, them: Own, side: Side, isFirst: boolean) => half(me[side], them[across(side)], isFirst);
  const persons = own.map((me, i) => {
    const them = own[1 - i] ?? me;
    return { ...me, left: halfOf(me, them, 'left', i === 0), right: halfOf(me, them, 'right', i === 0) };
  });
  const personAt = (i: number) => persons[i] ?? persons[0]!;

  return {
    /** Of somebody on their own, and the first of two. */
    alone: personAt(0),
    /** What a person's keys do on this seat. Those of a whole keyboard if they have a gamepad. */
    keyboardOf: (person: number, seat: Seat | undefined): ChoiceStore<string> => personAt(person)[typeof seat === 'string' ? seat : 'keyboard'],
    gamepadOf: (person: number): ChoiceStore<number> => personAt(person).gamepad,
  };
}
