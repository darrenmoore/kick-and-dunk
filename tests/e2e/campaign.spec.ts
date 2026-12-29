import { expect, test } from '@playwright/test';

/** A match that is over at once and ends as the next word of `window.results` says, because nobody can count on winning a real one. */
const QUICK_MATCH = `
  import { sampleOutcome } from '/src/game/ending/outcome.ts';
  export function startGame(stage, { plan, onOver }) {
    stage.dataset.against = plan.teams[1];
    const results = JSON.parse(sessionStorage.results);
    setTimeout(() => { sessionStorage.results = JSON.stringify(results.slice(1)); onOver(sampleOutcome(plan, results[0])); }, 1200);
    return { ready: Promise.resolve(), stop() {} };
  }`;

test('the whole tour from the title, losing now and then, and carrying on after a reload', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.route('**/src/game/play.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: QUICK_MATCH }));
  await page.addInitScript(() => { sessionStorage.results ??= JSON.stringify(['lost', 'won', 'won', 'lost', 'won', 'won', 'won']); });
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
  const goOn = async () => {
    await expect(next).toBeFocused({ timeout: 30_000 });
    await next.press('Enter');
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
  await goOn();
  await place('Japan');

  await page.reload();
  await campaign.click();
  await place('Japan');
  await playThere();
  await goOn();
  await place('USA');
  await playThere();
  await expect(again).toBeFocused({ timeout: 30_000 });
  await again.press('Enter');
  await goOn();
  await place('Brazil');
  await playThere();
  await goOn();
  await place('The Final');
  await playThere();
  await expect(page.locator('#game')).toHaveAttribute('data-against', 'sunset');
  await goOn();

  // The first time she wins the cup, the passport opens by itself and the medal lands in it.
  await expect(page.getByRole('listitem', { name: 'World Champion' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Map' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(play).toBeFocused();
  await page.getByRole('button', { name: 'Passport' }).press('Enter');
  await expect(page.getByRole('listitem', { name: /: stamped$/ })).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(page.locator('.passport-screen')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Passport' })).toBeFocused();

  // Back on the title, everything there still works.
  await page.getByRole('button', { name: 'Home' }).click();
  await expect(campaign).toBeFocused();
  await expect(page.locator('.tour')).toHaveCount(0);
  expect(errors).toEqual([]);
});
