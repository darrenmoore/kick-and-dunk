// A match waits until somebody presses something, for a script as well. The one way for tests and scripts to start it, for a page with a match on it
// or on its way. `press` is for whoever has no keyboard. Leaves as the countdown begins.
export async function pressToStart(page, { press = () => page.keyboard.press('Enter'), timeout = 60_000 } = {}) {
  const words = page.getByRole('img', { name: 'Ready? Press any button!' });
  await words.waitFor({ timeout });
  // Only from the first picture after the words, and a script can be quicker than that.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await press();
  await words.waitFor({ state: 'hidden', timeout: 5000 });
}
