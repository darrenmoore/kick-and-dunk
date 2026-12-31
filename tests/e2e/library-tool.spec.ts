import { expect, type Page, test } from './test.ts';

// Each stands alone, and between them they open a lot of things.
test.describe.configure({ mode: 'parallel' });

function problemsOn(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));
  return problems;
}

const things = (page: Page) => page.getByRole('navigation', { name: 'Things to look at' }).getByRole('link');

test('every animation plays, and every player can do one', async ({ page }) => {
  const problems = problemsOn(page);
  await page.goto('/tools/library/');
  await expect(things(page).first()).toBeVisible();
  for (const item of await things(page).all()) {
    await item.click();
    await expect(item).toHaveAttribute('aria-current', 'true');
  }
  // Not every player with every animation: each is a whole new body to build, and the animations are the same.
  for (const player of await page.getByRole('radio').all()) await player.check();
  expect(problems).toEqual([]);
});

for (const tab of ['Effects', 'Graphics']) {
  test(`everything under ${tab} opens and plays, with its choices`, async ({ page }) => {
    // Every effect in the colour of every team, and there are more of both all the time.
    test.setTimeout(180_000);
    const problems = problemsOn(page);
    await page.goto('/tools/library/');
    await page.getByRole('link', { name: tab }).click();
    await expect(page.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'true');

    expect(await things(page).count()).toBeGreaterThan(0);
    for (const item of await things(page).all()) {
      await item.click();
      await expect(item).toHaveAttribute('aria-current', 'true');
      // For an effect the choice is only a team's colour, and one more team should not make this slower.
      const choices = await page.getByRole('radio').all();
      for (const choice of tab === 'Effects' ? choices.slice(0, 2) : choices) await choice.check();
    }
    expect(problems).toEqual([]);
  });
}

test('everything under Menus is there, in each of its states', async ({ page }) => {
  const problems = problemsOn(page);
  await page.goto('/tools/library/#menus');
  const piece = page.frameLocator('.menu-piece');
  for (const item of await things(page).all()) {
    await item.click();
    await expect(item).toHaveAttribute('aria-current', 'true');
    for (const choice of await page.getByRole('radio').all()) {
      await choice.check();
      // Back is on every page. The piece itself is beside it.
      await expect(piece.locator('.title :is(button, input):not(.back)').first()).toBeVisible();
    }
  }
  expect(problems).toEqual([]);
});

test('a link stops something at one moment, and Game view shows it over the pitch and goes back', async ({ page }) => {
  const problems = problemsOn(page);
  await page.goto('/tools/library/#graphics/big-words?at=1');
  const words = page.getByRole('img', { name: 'Mega Dunk! 2 pts' });
  await expect(words).toBeVisible();

  const gameView = page.getByRole('button', { name: 'Game view' });
  const tab = page.getByRole('link', { name: 'Graphics' });
  await gameView.click();
  await expect(tab).toBeHidden();
  await expect(words).toBeAttached();
  await gameView.click();
  await expect(tab).toBeVisible();
  expect(problems).toEqual([]);
});

test('Loop starts something over once it has finished', async ({ page }) => {
  await page.goto('/tools/library/#graphics/big-words');
  const words = page.getByRole('img', { name: 'Mega Dunk! 2 pts' });
  await expect(words).toBeHidden();
  await page.getByRole('button', { name: 'Loop' }).click();
  await expect(words).toBeVisible();
});
