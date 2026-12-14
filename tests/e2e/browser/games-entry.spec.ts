import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalScroll } from './helpers';
import { BIG_SET_ID, TINY_SET_ID, playMatch, seedGamesLibrary, stubAudio } from './games-helpers';

test.use({ launchOptions: { args: ['--mute-audio'] } });

/** A game card on the Games page: its name leads, then the method and blurb (or ": <why not>" when disabled). */
const gameCard = (page: Page, name: string) =>
  page.getByRole('main').getByRole('list', { name: 'Games' }).getByRole('button', { name: new RegExp(`^${name}\\b`) });
/** A study-mode card on the Study hub. */
const modeCard = (page: Page, name: string) =>
  page.getByRole('main').getByRole('list', { name: 'Study modes' }).getByRole('button', { name: new RegExp(`^${name}\\b`) });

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
  await expect(page.locator('.study-cards')).toContainText(/best \d+\.\ds/);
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

test('empty library: Games and Study explain themselves and the sample starts a set', async ({ page }) => {
  await stubAudio(page);
  await page.goto('/#/games');
  await expect(page.getByText(/Nothing to play yet/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Match: Add a set, note or quiz first/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Try the sample' }).click();
  await expect(page).toHaveURL(/#\/set\/[a-z0-9]+/);
  await expect(page.locator('h2.page-title')).toContainText(/Cellular respiration/);

  await page.goto('/#/study');
  await expect(page.getByRole('heading', { name: 'Study', exact: true })).toBeVisible();
  await expect(page.locator('#study-item')).toBeVisible();
});

test('Study chips on Home open a game for the most recent item', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/');
  const chips = page.getByRole('group', { name: 'Play Botany cards' });
  await chips.getByRole('button', { name: 'Memory', exact: true }).click();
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
