import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalScroll, pickMode } from './helpers';
import { BIG_SET_ID, TINY_SET_ID, playMatch, seedGamesLibrary, stubAudio } from './games-helpers';

test.use({ launchOptions: { args: ['--mute-audio'] } });

/** A game card on the Games page: its name leads, then the blurb (or ": <why not>" when disabled). */
const gameCard = (page: Page, name: string) =>
  page.getByRole('main').getByRole('navigation', { name: 'Games' }).getByRole('button', { name: new RegExp(`^${name}\\b`) });
/** A study-mode card on the Study hub. */
const modeCard = (page: Page, name: string) =>
  page.getByRole('main').getByRole('navigation', { name: 'Study modes' }).getByRole('button', { name: new RegExp(`^${name}\\b`) });

test('Games page: the chooser switches the item and disabled reasons follow it', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/games');
  await expect(page.getByRole('heading', { name: 'Games', exact: true, level: 1 })).toBeVisible();
  await expect(page.locator('#games-item')).toHaveValue(`set:${BIG_SET_ID}`);
  await expect(gameCard(page, 'Memory')).toBeEnabled();

  await page.locator('#games-item').selectOption(`set:${TINY_SET_ID}`);
  await expect(page.getByRole('button', { name: /Memory: Memory needs/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Arcade: Arcade needs/ })).toBeDisabled();
  await expect(gameCard(page, 'Match')).toBeEnabled();

  await page.locator('#games-item').selectOption(`set:${BIG_SET_ID}`);
  await expect(gameCard(page, 'Memory')).toBeEnabled();
});

test('Games page: cards open the right game for the chosen set', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/games');
  await gameCard(page, 'Helix').click();
  await expect(page).toHaveURL(new RegExp(`#/set/${BIG_SET_ID}/helix$`));
  await expect(page.getByRole('region', { name: 'Helix' })).toBeVisible();
  await page.goBack();
  await gameCard(page, 'Assemble').click();
  await expect(page).toHaveURL(new RegExp(`#/set/${BIG_SET_ID}/assemble$`));
  await expect(page.getByRole('region', { name: 'Assemble' })).toBeVisible();
});

test('Games page: a quiz chosen there opens its game on a made set', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/games');
  await page.locator('#games-item').selectOption('quiz:quize2e0100');
  await gameCard(page, 'Memory').click();
  await expect(page).toHaveURL(/#\/set\/[a-z0-9]+\/memory$/);
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
});

test('Games page shows the best score after a round, like the set page does', async ({ page }) => {
  test.setTimeout(90_000);
  await seedGamesLibrary(page);
  await page.goto(`/#/set/${BIG_SET_ID}/match`);
  await page.getByRole('button', { name: 'Start game' }).click();
  // The board holds a random subset of the cards, so play whatever is dealt.
  await playMatch(page);
  await page.goto('/#/games');
  await expect(gameCard(page, 'Match')).toContainText(/best \d+\.\ds/);
});

test('Study hub: due row, chooser, mode cards and the link to Games', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/study');
  await expect(page.getByRole('heading', { name: 'Study', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review due cards' })).toBeVisible();
  await expect(page.locator('#study-item')).toBeVisible();
  await expect(modeCard(page, 'Recall')).toBeVisible();
  await page.getByRole('button', { name: /^All \d+ games/ }).click();
  await expect(page).toHaveURL(/#\/games$/);
  await page.getByRole('button', { name: /Back to studying/ }).click();
  await expect(page).toHaveURL(/#\/study$/);
});

test('Study hub: choosing a note makes its set on the first mode tap', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/study');
  await page.locator('#study-item').selectOption('note:notee2e0100');
  await modeCard(page, 'Flashcards').click();
  await expect(page).toHaveURL(/#\/set\/[a-z0-9]+\/flashcards$/);
  await expect(page.locator('button.flash-card')).toBeVisible();
});

test('empty library: every game opens and starts with the sample cards', async ({ page }) => {
  test.setTimeout(120_000);
  await stubAudio(page);
  const games = ['Match', 'Memory', 'Bond Lab', 'Arcade', 'Blocks', 'True or false', 'Crossword', 'Helix', 'Assemble'];
  await page.goto('/#/games');
  await expect(page.getByText(/every game opens with sample biology cards/)).toBeVisible();
  for (const game of games) await expect(gameCard(page, game)).toBeEnabled();
  for (const game of games) {
    await page.goto('/#/games');
    await gameCard(page, game).click();
    await expect(page).toHaveURL(/#\/set\/sample000\/[a-z]+$/);
    const start = page.getByRole('main').getByRole('button', { name: /^(Start|Play|Build|Begin)/ }).first();
    await expect(start, `${game} can start`).toBeEnabled();
    await start.click();
    await expect(start, `${game} started`).toHaveCount(0);
  }
  // The sample is one ordinary set now, not a copy per game.
  await page.goto('/#/games');
  await expect(page.locator('#games-item option')).toHaveCount(1);
});

test('a set too small for a game points to the sample cards', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/games');
  await expect(page.getByRole('button', { name: 'Play with sample cards' })).toHaveCount(0);
  await page.locator('#games-item').selectOption(`set:${TINY_SET_ID}`);
  await page.getByRole('button', { name: 'Play with sample cards' }).click();
  await expect(page.locator('#games-item')).toHaveValue('set:sample000');
  await gameCard(page, 'Arcade').click();
  await expect(page).toHaveURL(/#\/set\/sample000\/arcade$/);
});

test('the Games menu on Home opens a game for the most recent item', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/');
  await pickMode(page, 'Play Botany cards', 'Memory');
  await expect(page).toHaveURL(new RegExp(`#/set/${BIG_SET_ID}/memory$`));
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
});

test('the Games page has no sideways scroll at phone width', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/games');
  await expectNoHorizontalScroll(page, 'Games page');
  await page.goto('/#/study');
  await expectNoHorizontalScroll(page, 'Study hub');
});
