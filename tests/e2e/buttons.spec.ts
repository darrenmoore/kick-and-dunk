import { expect, type Page, test } from '@playwright/test';

/** At 1280 by 720, as in docs/game/style/. */
const SMALLEST_GAP = 16;
/** From the one main button to the bottom of the picture. */
const UNDER_MAIN = 36;
/** The pause card lies over the picture of the match, and all the others are in the menu. Nobody can press what is under another page. */
const BUTTONS = ':is(#menu, .pause-card) button:not([inert] *)';
const PAGES: readonly (readonly [name: string, address: string, presses: readonly RegExp[]])[] = [
  ['the title', '', []],
  ['Settings', '', [/^Settings/]],
  ['Controls', '', [/^Controls/]],
  ['How to play', '', [/^How to play/i]],
  ['the pause card', 'play', [/^Pause/]],
  ['Arcade', 'arcade', []],
  ['the arenas', 'arcade', [/^Where/]],
  ['the kinds of match', 'arcade', [/Match/]],
  ['More', 'arcade', [/^More/]],
  ['how many', '', [/^Arcade/]],
  ['somebody new', '', [/^Teams/]],
  ['the colours of a team', '', [/^Teams/, /^That is me/]],
  ['the badge of a team', '', [/^Teams/, /^That is me/, /^Blue/]],
  ['the name of a team', '', [/^Teams/, /^That is me/, /^Blue/, /^Wolf/]],
  ['Practice', 'practice', []],
  ['some lessons', 'practice', [/^First steps/]],
  ['dressing up', 'my-player', []],
  ['the map', 'campaign', []],
  ['the passport', 'campaign&at=usa', [/^Passport/]],
  ['the moves to learn', 'campaign&at=final', [/^Passport/, /^My moves/]],
  ['after a win on the tour', 'campaign=won&at=japan', []],
  // It goes on to the match by itself after a few seconds, so it has to be measured before that.
  ['the hello of a country', 'campaign=hello&at=usa', []],
  ['the end of a match', 'ending=won', []],
];

/** What is wrong with the buttons of the page as it is now. */
async function wrongOn(page: Page, name: string): Promise<string[]> {
  // Whatever is under the mouse is drawn bigger too.
  await page.mouse.move(0, 0);
  const buttons = page.locator(`${BUTTONS}:enabled`).filter({ visible: true });
  await expect(buttons.first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.wipe')).toHaveCount(0, { timeout: 30_000 });
  await page.waitForTimeout(700);
  const found = await page.evaluate(async ({ smallest, under, buttons }) => {
    // Whatever is chosen is drawn bigger, and grows over its neighbours.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise((done) => setTimeout(done, 300));
    const all = [...document.querySelectorAll<HTMLElement>(buttons)].filter((each) => each.checkVisibility({ visibilityProperty: true }))
      .map((each) => ({ text: each.ariaLabel ?? each.innerText.replace(/\s+/g, ' '), box: each.getBoundingClientRect() }));
    const outside = all.filter(({ box }) => box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight).map(({ text }) => `"${text}" is cut off`);
    const low = [...document.querySelectorAll('#menu .start:not([inert] *)')].filter((each) => each.checkVisibility({ visibilityProperty: true }))
      .map((each) => Math.round(innerHeight - each.getBoundingClientRect().bottom)).filter((left) => left < under).map((left) => `the main button is ${left} from the bottom`);
    const close = all.flatMap((a, i) => all.slice(i + 1).flatMap((b) => {
      const across = Math.max(a.box.left, b.box.left) - Math.min(a.box.right, b.box.right);
      const down = Math.max(a.box.top, b.box.top) - Math.min(a.box.bottom, b.box.bottom);
      const gap = Math.round(Math.max(across, down));
      return gap < smallest ? [`"${a.text}" and "${b.text}" are ${gap} apart`] : [];
    }));
    // The words on a card that is too small for them come out at the bottom.
    const tooFull = [...document.querySelectorAll<HTMLElement>(`${buttons} .text`)].filter((words) => words.checkVisibility()).flatMap((words) => {
      const [card, inner] = [words.closest('button')?.getBoundingClientRect(), words.getBoundingClientRect()];
      return card && (inner.bottom > card.bottom || inner.top < card.top) ? [`"${words.innerText.replace(/\s+/g, ' ')}" does not fit on its button`] : [];
    });
    return { many: all.length, wrong: [...outside, ...low, ...close, ...tooFull] };
  }, { smallest: SMALLEST_GAP, under: UNDER_MAIN, buttons: BUTTONS });
  expect(found.many, name).toBeGreaterThan(0);
  return found.wrong.map((each) => `${name}: ${each}`);
}

test('no two buttons on any page are so close that she presses the wrong one, and all of them can be seen', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  const wrong: string[] = [];
  for (const [name, address, presses] of PAGES) {
    await page.goto(`/?mute&quality=low&${address}`);
    for (const press of presses) await page.getByRole('button', { name: press }).first().click({ timeout: 30_000 });
    wrong.push(...await wrongOn(page, name));
  }
  expect(wrong).toEqual([]);
});

test('the same on the pages that only two people see', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    navigator.getGamepads = () => [];
    const look = { number: 7, hair: { style: 'ponytail', color: '#6a2fd0' }, skin: '#c98a5e', extras: [], body: { height: 1.3, build: 1, headSize: 1 } };
    localStorage.setItem('kick-and-dunk.my-player', JSON.stringify({ one: { ...look, name: 'Sky' }, p2: { ...look, name: 'Wilhelmina' } }));
    localStorage.setItem('kick-and-dunk.training', '{"one":{"asked":true},"p2":{"asked":true}}');
    localStorage.setItem('kick-and-dunk.profiles', '{"last":["one","p2"]}');
  });
  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: 'Arcade' }).click();
  await page.getByRole('button', { name: '2 players' }).click();
  for (const [key, name] of [['f', 'Player 1'], ['/', 'Player 2']] as const) {
    await page.keyboard.press(key);
    await expect(page.getByRole('group', { name })).toContainText('Pick your team');
  }
  const wrong = await wrongOn(page, 'who is playing');
  for (const key of ['f', ',']) await page.keyboard.press(key);
  await expect(page.getByRole('heading', { name: 'Sky FC against Wilhelmina FC' })).toBeVisible({ timeout: 30_000 });
  const controls = page.getByRole('button', { name: /^Controls/ });
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(controls).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await controls.click();
  await expect(page.locator('.whose button')).toHaveCount(2);
  wrong.push(...await wrongOn(page, 'Controls for two'));
  expect(wrong).toEqual([]);
});
