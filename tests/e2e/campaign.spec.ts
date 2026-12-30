import { expect, type Page, test } from '@playwright/test';

/** A match that is over at once and ends as the next word of `window.results` says, because nobody can count on winning a real one.
 * With "gold" she does five different moves in it first. */
const QUICK_MATCH = `
  import { sampleOutcome } from '/src/game/ending/outcome.ts';
  export function startGame(stage, { plan, onOver, onStep }) {
    stage.dataset.against = plan.teams[1];
    const results = JSON.parse(sessionStorage.results);
    setTimeout(() => { sessionStorage.results = JSON.stringify(results.slice(1));
      const [ending, isGold] = results[0].split(' ');
      const moves = isGold ? ['header', 'jump-shot', 'wall-run', 'dodge', 'slam-dunk'] : [];
      onStep(moves.map((move) => ({ type: 'move', stage: 'act', move, player: plan.mine, at: { x: 0, y: 0, z: 0 } })), { plays: {} });
      onOver(sampleOutcome(plan, ending));
    }, 1200);
    return { ready: Promise.resolve(), stop() {} };
  }`;

/** Out of a lesson before she has done it. */
async function stopLearning(page: Page) {
  await expect(page.locator('.lesson-line')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /^Pause/ }).click();
  await page.getByRole('button', { name: 'Stop playing' }).click();
}
const toLearn = (page: Page, name: string, words: string) => page.getByRole('button', { name }).filter({ hasText: words });

test('the whole tour from the title, losing now and then, and carrying on after a reload', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.route('**/src/game/play.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: QUICK_MATCH }));
  await page.addInitScript(() => { sessionStorage.results ??= JSON.stringify(['lost', 'won', 'won', 'lost', 'won', 'won', 'won gold']); });
  const campaign = page.getByRole('button', { name: 'Campaign' });
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const go = page.getByRole('button', { name: 'Go!' });
  const again = page.getByRole('button', { name: 'Again!' });
  const next = page.getByRole('button', { name: 'Next' });
  const place = (name: string) => expect(page.getByRole('heading', { name })).toBeVisible();
  const playThere = async () => {
    await play.press('Enter');
    await go.press('Enter');
  };
  /** The captain has a move for her, and she says when. */
  const goOn = async (what: 'Learn it!' | 'Later') => {
    await expect(page.getByRole('button', { name: 'Learn it!' })).toBeFocused({ timeout: 30_000 });
    await page.getByRole('button', { name: what }).press('Enter');
  };

  await page.goto('/?mute&quality=low');
  await campaign.click();
  await place('Thailand');
  // The wrong country, perhaps: back is back, and not into the match.
  await play.press('Enter');
  await expect(go).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(play).toBeFocused();
  await place('Thailand');
  await playThere();
  await expect(again).toBeFocused({ timeout: 30_000 });
  await again.press('Enter');
  await goOn('Learn it!');
  // In the middle of the lesson she has had enough. The tour goes on.
  await stopLearning(page);
  await place('Japan');

  await page.reload();
  await campaign.click();
  await place('Japan');
  await playThere();
  await goOn('Learn it!');
  const line = page.locator('.lesson-line');
  await expect(line).toContainText('Press', { timeout: 40_000 });
  await page.keyboard.press('c', { delay: 80 });
  await expect(page.getByRole('button', { name: 'All done!' })).toBeFocused({ timeout: 30_000 });
  await page.keyboard.press('Enter');
  await place('USA');
  await playThere();
  await expect(again).toBeFocused({ timeout: 30_000 });
  await again.press('Enter');
  await goOn('Later');
  await place('Brazil');
  await playThere();
  await goOn('Later');
  await place('The Final');
  await playThere();
  await expect(page.locator('#game')).toHaveAttribute('data-against', 'sunset');
  await expect(next).toBeFocused({ timeout: 30_000 });
  await next.press('Enter');

  // The first time she wins the cup, the passport opens by itself and the medal lands in it.
  await expect(page.getByRole('listitem', { name: 'World Champion' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Map' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(play).toBeFocused();
  await page.getByRole('button', { name: 'Passport' }).press('Enter');
  await expect(page.getByRole('listitem', { name: /: stamped$/ })).toHaveCount(4);
  await expect(page.getByRole('listitem', { name: 'The Final: gold stamp' })).toBeVisible();

  // The move she left is still there to learn, the one she did can be done once more, and out of the lesson she is back in the passport.
  await page.getByRole('button', { name: 'My moves' }).press('Enter');
  await expect(toLearn(page, 'Dodge', 'Once more')).toBeVisible();
  await expect(toLearn(page, 'Wall Run', 'New!')).toBeFocused();
  await page.keyboard.press('Enter');
  await stopLearning(page);
  await expect(page.locator('.passport-screen')).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('.passport-screen')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Passport' })).toBeFocused();

  // Back on the title, everything there still works.
  await page.getByRole('button', { name: 'Home' }).click();
  await expect(campaign).toBeFocused();
  await expect(page.locator('.tour')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a tour from before there were moves to learn has everything it had, and nothing to do first', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kick-and-dunk.campaign', '{"one":{"stamps":["thailand","japan"],"gold":[],"moves":[],"losses":{"usa":1},"at":"japan"}}'));
  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: 'Campaign' }).click();
  await expect(page.getByRole('heading', { name: 'USA' })).toBeVisible();
  await expect(page.locator('.new-mark')).toHaveCount(0);
  await page.getByRole('button', { name: 'Passport' }).click();
  await expect(page.getByRole('listitem', { name: /: stamped$/ })).toHaveCount(2);
  await page.getByRole('button', { name: 'My moves' }).click();
  await expect(toLearn(page, 'Wall Run', 'Once more')).toBeVisible();
  await expect(toLearn(page, 'Dodge', 'Once more')).toBeVisible();
});
