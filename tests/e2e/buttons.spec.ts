import { expect, gameTime, holdKey, type Page, test } from './test.ts';

// Each stands alone, and between them they open every page there is.
test.describe.configure({ mode: 'parallel' });

/** At 1280 by 720, as in docs/game/style/. */
const PIXELS = { gap: 16, edge: 36, yellow: 80, other: 56, text: 18, side: 5 };
/** Without the way back and tabs. */
const MOST = 6;
/** Hats, colours, teams: all of it is one question. */
const MOST_IN_A_COLLECTION = 12;
/** Whatever lies over the picture of a match, and all the others are in the menu. Nobody can press what is under another page. */
const PLACES = ':is(#menu, .pause-card, .picture .over)';

interface Asked {
  address?: string;
  presses?: readonly RegExp[];
  /** What the browser remembers. Left out: nobody has a player of their own, and Learn first? has been answered. */
  kept?: Readonly<Record<string, string>>;
  /** Whatever has to happen before the page is there. */
  before?(page: Page): Promise<void>;
  isCollection?: boolean;
  /** How many there may be beside the cards of a collection, which are then counted by themselves. Only for dressing up. */
  around?: number;
  /** There is nothing to go back to: the title, a match that stands still, and a match that is over. */
  hasNoBack?: boolean;
}
const USUAL = { 'kick-and-dunk.training': '{"one":{"asked":true}}', 'kick-and-dunk.arcade': '{"team":"blue"}' };

/** With another key for shooting, so that there is something to put back. */
const CHANGED = { ...USUAL, 'kick-and-dunk.keyboard': '{"preset":"arrows","changes":{"arrows":{"shoot":"KeyG"}}}' };

/** Three stars for flicking it up. */
async function learn(page: Page) {
  const line = page.locator('.lesson-line');
  for (let i = 0; i < 3; i++) {
    await expect(line).toContainText('Press', { timeout: 30_000 });
    await holdKey(page, 'c', 80);
    await expect(line).not.toContainText('Press');
  }
  await expect(page.getByRole('region', { name: 'Well done' })).toBeVisible({ timeout: 30_000 });
}

/** The page before it is there for a moment longer, while the pictures for the new one are drawn. */
const asks = (question: string) => (page: Page) => expect(page.getByRole('heading', { name: question })).toBeVisible({ timeout: 30_000 });

/** In parts, so that two browsers can share them. */
const PAGES: Readonly<Record<string, Readonly<Record<string, Asked>>>> = {
  'the title, Settings and a pause': {
    'the title': { hasNoBack: true },
    Settings: { presses: [/^Settings/] },
    Sound: { presses: [/^Settings/, /^Sound/] },
    Picture: { presses: [/^Settings/, /^Picture/] },
    'the views of the camera': { presses: [/^Settings/, /^Picture/, /^Camera/] },
    Playing: { presses: [/^Settings/, /^Playing/] },
    'changing player': { presses: [/^Settings/, /^Playing/, /^Change player/] },
    Controls: { presses: [/^Settings/, /^Controls/], kept: CHANGED },
    'Change buttons': { presses: [/^Settings/, /^Controls/, /^Change buttons/], kept: CHANGED, isCollection: true },
    'the pause card': { address: 'play', presses: [/^Pause/], hasNoBack: true },
  },
  Arcade: {
    'Learn first?': { presses: [/^Arcade/], kept: { 'kick-and-dunk.arcade': '{"team":"blue"}' } },
    Arcade: { address: 'arcade' },
    'the arenas': { address: 'arcade', presses: [/^Where/] },
    'the kinds of match': { address: 'arcade', presses: [/Match/], isCollection: true },
    'whom to play against': { address: 'arcade', presses: [/^Against/] },
    'More, with a team to choose': { address: 'arcade', presses: [/^More/] },
    'how hard': { address: 'arcade', presses: [/^More/, /^How hard/] },
    'how many': { presses: [/^Arcade/], before: asks('How many players?') },
  },
  'a new team and dressing up': {
    'somebody new': { presses: [/^Teams/], before: asks('Who are you?'), isCollection: true },
    'the colours of a team': { presses: [/^Teams/, /^That is me/], isCollection: true },
    'the badge of a team': { presses: [/^Teams/, /^That is me/, /^Blue/], isCollection: true },
    'the name of a team': { presses: [/^Teams/, /^That is me/, /^Blue/, /^Wolf/] },
    // Turning them round, a name, a number, and Surprise me!.
    'dressing up': { address: 'my-player', isCollection: true, around: 5 },
    'dressing up, the hats': { address: 'my-player', presses: [/^Hats$/], isCollection: true, around: 5 },
  },
  Practice: {
    Practice: { address: 'practice' },
    'How to play': { address: 'practice', presses: [/^How to play/] },
    'the last of How to play': {
      address: 'practice', presses: [/^How to play/],
      async before(page) {
        for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
        await expect(page.getByRole('button', { name: 'Try it!' })).toBeVisible();
      },
    },
    'some lessons': { address: 'practice', presses: [/^First steps/] },
    'after a lesson': { address: 'practice=flick-up&seed=3', before: learn },
  },
  'the Campaign and the end of a match': {
    'the map': { address: 'campaign&at=usa' },
    'which team is hers': { address: 'campaign&at=usa', presses: [/^Our team/], isCollection: true },
    'the passport': { address: 'campaign&at=usa', presses: [/^Passport/] },
    'the passport with the cup': {
      address: 'campaign=crowned&at=final',
      // The map comes first, and nothing can be pressed until the cup has landed.
      before: (page) => expect(page.locator('.passport-screen [data-back]')).toBeEnabled({ timeout: 30_000 }),
    },
    'the moves to learn': { address: 'campaign&at=final', presses: [/^Passport/, /^My moves/] },
    'after a win on the tour': { address: 'campaign=won&at=japan', hasNoBack: true },
    'after losing on the tour': { address: 'campaign=lost&at=japan', hasNoBack: true },
    'the hello of a country': { address: 'campaign=hello&at=usa' },
    'the end of a match': { address: 'ending=won', hasNoBack: true },
  },
};

/** Until everything that can be pressed has been in the same place for some pictures. */
const untilStill = (page: Page) => page.evaluate((places) => new Promise<void>((done) => {
  let [was, same] = ['', 0];
  requestAnimationFrame(function look() {
    const now = JSON.stringify([...document.querySelectorAll(['button', 'a', 'input'].map((each) => `${places} ${each}`).join())].map((each) => each.getBoundingClientRect()));
    same = now === was ? same + 1 : 0;
    was = now;
    if (same >= 5) done();
    else requestAnimationFrame(look);
  });
}), PLACES);

/** What is wrong with the page as it is now. */
async function wrongOn(page: Page, name: string, { isCollection = false, hasNoBack = false, around }: Asked): Promise<string[]> {
  // Whatever is under the mouse is drawn bigger too.
  await page.mouse.move(0, 0);
  await expect(page.locator(`${PLACES} button:enabled:not([inert] *)`).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  // The page before may still be there for a moment. One that never gets a way back is told of below.
  if (!hasNoBack) await page.locator(`${PLACES} [data-back]:not([inert] *)`).filter({ visible: true }).first().waitFor({ timeout: 5_000 }).catch(() => {});
  await expect(page.locator('.wipe')).toHaveCount(0, { timeout: 30_000 });
  await gameTime(page, 700);
  // Whatever is chosen is drawn bigger, and grows over its neighbours.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await gameTime(page, 300);
  await untilStill(page);
  // For looking at them all before and after a change: PICTURES=temp/screenshots/before npx playwright test buttons
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${name.replace(/[^\w ]/g, '')}.png` });
  const found = await page.evaluate(({ least, most, hasNoBack, around, places }) => {
    const seen = (what: string) => [...document.querySelectorAll<HTMLElement>(what.split(',').map((each) => `${places} ${each.trim()}:not([inert] *)`).join())].filter((each) => each.checkVisibility({ visibilityProperty: true }));
    const wordsOf = (each: HTMLElement) => (each.ariaLabel ?? each.innerText).replace(/\s+/g, ' ');
    const all = seen('button, a, input').map((element) => ({ element, text: wordsOf(element), box: element.getBoundingClientRect() }));
    const wrong = all.filter(({ box }) => box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight).map(({ text }) => `"${text}" is cut off`);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
      const across = Math.max(a.box.left, b.box.left) - Math.min(a.box.right, b.box.right);
      const down = Math.max(a.box.top, b.box.top) - Math.min(a.box.bottom, b.box.bottom);
      const gap = Math.round(Math.max(across, down));
      if (gap < least.gap) wrong.push(`"${a.text}" and "${b.text}" are ${gap} apart`);
    }));
    // The words on a card that is too small for them come out at the bottom, and a long one at the side.
    for (const words of seen('button .text')) {
      const [card, inner] = [words.closest('button')?.getBoundingClientRect(), words.getBoundingClientRect()];
      if (card && (inner.bottom > card.bottom || inner.top < card.top)) wrong.push(`"${wordsOf(words)}" does not fit on its button`);
      const across = document.createRange();
      across.selectNodeContents(words);
      const { left, right } = across.getBoundingClientRect();
      if (card && Math.min(left - card.left, card.right - right) < least.side) wrong.push(`"${wordsOf(words)}" is too wide for its button`);
    }

    const backs = all.filter(({ element }) => element.matches('[data-back]'));
    if (backs.length !== (hasNoBack ? 0 : 1)) wrong.push(`there are ${backs.length} ways back`);
    for (const { box } of backs) if (Math.round(box.left) !== least.edge || Math.round(box.top) !== least.edge) wrong.push(`Back is at ${Math.round(box.left)}, ${Math.round(box.top)}`);
    const toPress = all.filter(({ element }) => !element.matches('[data-back], .tab, .whose button'));
    const counted = around === undefined ? toPress : toPress.filter(({ element }) => element.matches('.choice'));
    if (counted.length > most) wrong.push(`there are ${counted.length} things to press`);
    if (around !== undefined && toPress.length - counted.length > around) wrong.push(`there are ${toPress.length - counted.length} things round the cards`);
    // In Practice, the card that comes next is the yellow one.
    const yellow = toPress.filter(({ element }) => element.matches('.yellow, .practice .next'));
    if (yellow.length > 1) wrong.push(`${yellow.length} are yellow`);
    for (const { element, text, box } of toPress) {
      const edge = Math.round(Math.min(box.left, box.top, innerWidth - box.right, innerHeight - box.bottom));
      if (edge < least.edge) wrong.push(`"${text}" is ${edge} from the edge`);
      const height = Math.round(box.height);
      if (height < (element.matches('.yellow') ? least.yellow : least.other)) wrong.push(`"${text}" is ${height} high`);
    }
    for (const element of seen('*')) {
      const own = [...element.childNodes].filter((node) => node instanceof Text).map((node) => node.data.trim()).join('');
      const size = Math.round(parseFloat(getComputedStyle(element).fontSize) * 10) / 10;
      if (own && !(element instanceof SVGElement) && size < least.text) wrong.push(`"${own}" is written in ${size}`);
    }
    return { many: all.length, wrong };
  }, { least: PIXELS, most: isCollection ? MOST_IN_A_COLLECTION : MOST, hasNoBack, around, places: PLACES });
  expect(found.many, name).toBeGreaterThan(0);
  return found.wrong.map((each) => `${name}: ${each}`);
}

/**
 * What cannot be reached with only the arrow keys. A controller goes the same way: both are in navigate.ts. Every way is tried once from everything
 * that has been reached, beginning where the ring comes back after it had gone.
 */
async function outOfReach(page: Page, name: string): Promise<string[]> {
  const all = () => page.evaluate((places) => {
    const seen = [...document.querySelectorAll<HTMLElement>(['button', 'a', 'input'].map((each) => `${places} ${each}:not([inert] *)`).join())]
      .filter((each) => each.checkVisibility({ visibilityProperty: true }) && !each.matches(':disabled, .tab:not([aria-current])'));
    // A number that changes is still the same button.
    return seen.map((each) => ({ label: (each.ariaLabel ?? each.innerText).replace(/[\s\d]+/g, ' ').trim(), isHere: each === document.activeElement }));
  }, PLACES);
  const wanted = new Set((await all()).map(({ label }) => label));
  const here = async () => (await all()).find(({ isHere }) => isHere)?.label;
  // Another tab opens as soon as the ring is on it, and then this is another page. So it begins at the open one.
  const tab = page.locator(`${PLACES} .tab[aria-current]`);
  const isTabbed = await tab.count() > 0;
  if (isTabbed) await tab.focus();
  else await page.keyboard.press('ArrowDown');
  const reached = new Set<string>();
  const first = await here();
  const waiting = [first];
  for (let from = waiting.pop(); from !== undefined; from = waiting.pop()) {
    if (reached.has(from)) continue;
    reached.add(from);
    if ([...wanted].every((each) => reached.has(each))) break;
    for (const way of isTabbed && from === first ? ['ArrowDown'] : ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) {
      await page.evaluate(([places, label]) => [...document.querySelectorAll<HTMLElement>(['button', 'a', 'input'].map((each) => `${places} ${each}:not([inert] *)`).join())]
        .find((each) => each.checkVisibility({ visibilityProperty: true }) && (each.ariaLabel ?? each.innerText).replace(/[\s\d]+/g, ' ').trim() === label)?.focus(), [PLACES, from] as const);
      await page.keyboard.press(way);
      const to = await here();
      if (to !== undefined && !reached.has(to)) waiting.push(to);
    }
  }
  return [...wanted].filter((each) => !reached.has(each)).map((each) => `${name}: the arrow keys do not get to "${each}"`);
}

/** What is left to press, coming from the page before, or undefined if this one does not begin with the same presses. */
function onwards(last: Asked | undefined, { address, kept, presses = [], before }: Asked): readonly RegExp[] | undefined {
  const pressed = last?.presses ?? [];
  // Looking at a page takes the ring off everything, so whoever goes on with the keys needs a new one.
  if (!last || last.before || before || last.address !== address || last.kept !== kept) return undefined;
  return pressed.every((press, i) => String(press) === String(presses[i])) ? presses.slice(pressed.length) : undefined;
}

for (const [part, pages] of Object.entries(PAGES)) {
  test(`on every page she sees one way back, one yellow button at the most, and few enough things to press, far enough apart and big enough: ${part}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/?mute&quality=low');
    const wrong: string[] = [];
    let last: Asked | undefined;
    for (const [name, asked] of Object.entries(pages)) {
      const left = onwards(last, asked);
      if (!left) {
        await page.evaluate((kept) => {
          localStorage.clear();
          for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, value);
        }, asked.kept ?? USUAL);
        await page.goto(`/?mute&quality=low&${asked.address ?? ''}`);
      }
      for (const press of left ?? asked.presses ?? []) await page.getByRole('button', { name: press }).first().click({ timeout: 30_000 });
      await asked.before?.(page);
      wrong.push(...await wrongOn(page, name, asked), ...await outOfReach(page, name));
      last = asked;
    }
    expect(wrong).toEqual([]);
  });
}

test('the same on the pages that only two people see', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    navigator.getGamepads = () => [];
    const look = { number: 7, hair: { style: 'ponytail', color: '#6a2fd0' }, skin: '#c98a5e', extras: [], body: { height: 1.3, build: 1, headSize: 1 } };
    localStorage.setItem('kick-and-dunk.my-player', JSON.stringify({ one: { ...look, name: 'Sky' }, p2: { ...look, name: 'Wilhelmina' } }));
    localStorage.setItem('kick-and-dunk.training', '{"one":{"asked":true},"p2":{"asked":true}}');
    localStorage.setItem('kick-and-dunk.profiles', '{"last":["one","p2"]}');
  });
  const wrong: string[] = [];
  const press = async (...names: readonly RegExp[]) => {
    for (const name of names) await page.getByRole('button', { name }).click({ timeout: 30_000 });
  };
  await page.goto('/?mute&quality=low');
  await press(/^Teams/);
  wrong.push(...await wrongOn(page, 'whose team', {}));
  await page.goto('/?mute&quality=low&my-player');
  await press(/^Surprise me/);
  await expect(page.getByRole('button', { name: 'Put back' })).toBeVisible();
  // As on her own, and Put back, Our team and Take away.
  wrong.push(...await wrongOn(page, 'dressing up, with everything there', { isCollection: true, around: 8 }));
  await press(/^Take away/);
  await expect(page.getByRole('heading', { name: 'Take Sky FC away?' })).toBeVisible({ timeout: 30_000 });
  wrong.push(...await wrongOn(page, 'taking a team away', {}));
  await page.goto('/?mute&quality=low&arcade');
  await press(/^More/);
  wrong.push(...await wrongOn(page, 'More', {}));

  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: 'Arcade' }).click();
  await page.getByRole('button', { name: '2 players' }).click();
  for (const [key, name] of [['f', 'Player 1'], ['/', 'Player 2']] as const) {
    await page.keyboard.press(key);
    await expect(page.getByRole('group', { name })).toContainText('Pick your team');
  }
  wrong.push(...await wrongOn(page, 'who is playing', { isCollection: true }));
  await page.keyboard.press('f');
  await expect(page.getByRole('group', { name: 'Player 2' }).getByText('Taken').filter({ visible: true })).toHaveCount(1);
  await page.keyboard.press(',');
  await expect(page.getByRole('heading', { name: 'Sky FC against Wilhelmina FC' })).toBeVisible({ timeout: 30_000 });
  const settings = page.getByRole('button', { name: /^Settings/ });
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(settings).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await settings.click();
  await press(/^Playing/);
  wrong.push(...await wrongOn(page, 'Playing for two', {}));
  await press(/^Change player: Wilhelmina/);
  wrong.push(...await wrongOn(page, 'changing player for one of two', {}));
  for (let i = 0; i < 2; i++) await page.keyboard.press('Escape');
  await press(/^Controls/);
  await expect(page.locator('.whose button')).toHaveCount(2);
  wrong.push(...await wrongOn(page, 'Controls for two', {}));
  await press(/^Change buttons/, /^Shoot/);
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: 'Put it back' })).toBeVisible();
  wrong.push(...await wrongOn(page, 'Change buttons for two', { isCollection: true }));
  expect(wrong).toEqual([]);
});

test('the longest name that can be typed stays on its card', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    navigator.getGamepads = () => [];
    const look = { name: 'W'.repeat(14), number: 7, hair: { style: 'ponytail', color: '#6a2fd0' }, skin: '#c98a5e', extras: [], body: { height: 1.3, build: 1, headSize: 1 } };
    localStorage.setItem('kick-and-dunk.my-player', JSON.stringify({ one: look, p2: look, p3: look }));
    localStorage.setItem('kick-and-dunk.training', '{"one":{"asked":true}}');
    localStorage.setItem('kick-and-dunk.profiles', '{"last":["one","p2"]}');
  });
  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: /^Teams/ }).click();
  await expect(page.getByRole('button', { name: 'W'.repeat(14) })).toHaveCount(3, { timeout: 30_000 });
  const wrong = await wrongOn(page, 'whose team', {});
  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: 'Arcade' }).click();
  await page.getByRole('button', { name: '2 players' }).click();
  for (const [key, name] of [['f', 'Player 1'], ['/', 'Player 2']] as const) {
    await page.keyboard.press(key);
    await expect(page.getByRole('group', { name })).toContainText('Pick your team');
  }
  wrong.push(...await wrongOn(page, 'who is playing', { isCollection: true }));
  expect(wrong).toEqual([]);
});
