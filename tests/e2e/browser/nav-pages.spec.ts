import { expect, test } from '@playwright/test';
import { BIG_SET_ID, CARDS, DECK_ID, NOTE_ID, QUIZ_ID, TINY_SET_ID, seedGamesLibrary, stubAudio } from './games-helpers';

test.use({ launchOptions: { args: ['--mute-audio'] } });

async function setCount(page: import('@playwright/test').Page): Promise<string> {
  await page.goto('/#/sets');
  return (await page.locator('.content-home-head .meta').textContent()) ?? '';
}

test('Notes home: count, search, sort and New note', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/notes');
  await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();
  await expect(page.locator('.content-home-head')).toContainText('4 notes');
  await expect(page.getByText('Botany note')).toBeVisible();

  await page.getByPlaceholder('Search notes').fill('Marine');
  await expect(page.getByText('Marine basics')).toBeVisible();
  await expect(page.getByText('Botany note')).toHaveCount(0);
  await page.getByPlaceholder('Search notes').fill('');
  await expect(page.getByText('Botany note')).toBeVisible();

  await page.locator('.content-home-tools select').selectOption('az');
  await expect(page.locator('.lead-list .lead-title').first()).toHaveText('Alpha topics');

  await page.getByRole('button', { name: 'New note' }).first().click();
  await expect(page).toHaveURL(/#\/note\/[a-z0-9]+$/);
});

test('Flashcards home: count, New set goes Home to paste, Import opens the importer', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/sets');
  await expect(page.getByRole('heading', { name: 'Flashcards', exact: true })).toBeVisible();
  await expect(page.locator('.content-home-head')).toContainText('2 sets');
  await page.getByRole('button', { name: 'New set' }).first().click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('#feedback-input')).toBeFocused();

  await page.goto('/#/sets');
  await page.getByRole('button', { name: 'Import cards' }).first().click();
  await expect(page).toHaveURL(/#\/library$/);
  await expect(page.getByRole('button', { name: 'Import set' })).toHaveAttribute('aria-expanded', 'true');
});

test('Flashcards home: a row opens the set and its chips open modes', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/sets');
  const chips = page.getByRole('group', { name: 'Study Botany cards' });
  await chips.getByRole('button', { name: 'Crossword', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`#/set/${BIG_SET_ID}/crossword$`));
  await page.goBack();
  // Reopening the set you are in resumes it where you were, so open the other set's row.
  await page.getByRole('button', { name: /^Tiny set/ }).click();
  await expect(page).toHaveURL(new RegExp(`#/set/${TINY_SET_ID}$`));
});

test('Quizzes home: count, search and the Ask AI new action', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/quizzes');
  await expect(page.getByRole('heading', { name: 'Quizzes', exact: true })).toBeVisible();
  await expect(page.locator('.content-home-head')).toContainText('4 quizzes');
  await page.getByPlaceholder('Search quizzes').fill('Cell');
  await expect(page.getByText('Cell quiz')).toBeVisible();
  await expect(page.getByText('Botany quiz')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ask AI to make a quiz' }).first().click();
  await expect(page).toHaveURL(/#\/ask$/);
});

test('Presentations home: count, Present opens the deck, New presentation creates one', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/presentations');
  await expect(page.getByRole('heading', { name: 'Presentations', exact: true })).toBeVisible();
  await expect(page.locator('.content-home-head')).toContainText('2 presentations');
  await page.getByRole('button', { name: /Plant parts/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`#/deck/${DECK_ID}$`));
  await page.goto('/#/presentations');
  await page.getByRole('button', { name: 'New presentation' }).first().click();
  await expect(page).toHaveURL(/#\/deck\/[a-z0-9]+$/);
  await expect(page.locator('#deck-title')).toBeVisible();
});

test('per-type homes show empty states with a way to start', async ({ page }) => {
  await stubAudio(page);
  await page.goto('/#/notes');
  await expect(page.getByText(/No notes yet/)).toBeVisible();
  await page.goto('/#/sets');
  await expect(page.getByText(/No sets yet/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try the sample' })).toBeVisible();
  await page.goto('/#/quizzes');
  await expect(page.getByText(/No quizzes yet/)).toBeVisible();
  await page.goto('/#/presentations');
  await expect(page.getByText(/No presentations yet/)).toBeVisible();
});

test('item pages share one pattern: breadcrumb, title, meta, actions and a Study strip', async ({ page }) => {
  await seedGamesLibrary(page);

  await page.goto(`/#/set/${BIG_SET_ID}`);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Botany cards');
  await expect(page.locator('h2.page-title')).toHaveText('Botany cards');
  await expect(page.locator('.set-meta')).toContainText(/cards/);
  await expect(page.getByRole('button', { name: 'Edit notes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Study', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Games', exact: true })).toBeVisible();

  await page.goto(`/#/note/${NOTE_ID}`);
  const noteCrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(noteCrumbs).toContainText('Library');
  await expect(noteCrumbs).toContainText('Botany note');
  await expect(page.locator('#note-title-input')).toHaveValue('Botany note');
  await expect(page.locator('.note-words')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make a study set' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Study this note' })).toBeVisible();

  await page.goto(`/#/quiz/${QUIZ_ID}`);
  const quizCrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(quizCrumbs).toContainText('Library');
  await expect(quizCrumbs).toContainText('Botany quiz');
  await expect(page.locator('#quiz-title')).toHaveValue('Botany quiz');
  await expect(page.locator('.quiz-meta')).toContainText(/5 questions/);
  await expect(page.getByRole('button', { name: 'Start quiz' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Study these questions' })).toBeVisible();

  await page.goto(`/#/deck/${DECK_ID}`);
  const deckCrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(deckCrumbs).toContainText('Library');
  await expect(deckCrumbs).toContainText('Plant parts');
  await expect(page.locator('#deck-title')).toHaveValue('Plant parts');
  await expect(page.locator('.deck-meta')).toContainText(/5 slides/);
  await expect(page.getByRole('button', { name: 'Edit slides' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Study these slides' })).toBeVisible();
});

test('a note: the first Study tap makes its set, the second reuses it', async ({ page }) => {
  await seedGamesLibrary(page);
  expect(await setCount(page)).toContain('2 sets');
  await page.goto(`/#/note/${NOTE_ID}`);
  const chips = page.getByRole('group', { name: 'Study this note' });
  await chips.getByRole('button', { name: 'Flashcards', exact: true }).click();
  await expect(page).toHaveURL(/#\/set\/[a-z0-9]+\/flashcards$/);
  const madeId = page.url().match(/#\/set\/([a-z0-9]+)\//)?.[1];
  expect(madeId).toBeTruthy();

  await page.goto(`/#/note/${NOTE_ID}`);
  await expect(page.getByText(/From its study set/)).toBeVisible();
  await page.getByRole('group', { name: 'Study this note' }).getByRole('button', { name: 'Memory', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`#/set/${madeId}/memory$`));
  expect(await setCount(page)).toContain('3 sets');
});

test('a quiz: Study taps make one set from its questions and reuse it', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto(`/#/quiz/${QUIZ_ID}`);
  const chips = page.getByRole('group', { name: 'Study this quiz as flashcards' });
  await chips.getByRole('button', { name: 'Flashcards', exact: true }).click();
  await expect(page).toHaveURL(/#\/set\/[a-z0-9]+\/flashcards$/);
  const madeId = page.url().match(/#\/set\/([a-z0-9]+)\//)?.[1];

  await page.goto(`/#/quiz/${QUIZ_ID}`);
  await page.getByRole('group', { name: 'Study this quiz as flashcards' }).getByRole('button', { name: 'Match', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`#/set/${madeId}/match$`));
  expect(await setCount(page)).toContain('3 sets');
});

test('a presentation: Study these slides makes a set once and reuses it', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto(`/#/deck/${DECK_ID}`);
  await page.getByRole('group', { name: 'Study these slides as flashcards' }).getByRole('button', { name: 'Flashcards', exact: true }).click();
  await expect(page).toHaveURL(/#\/set\/[a-z0-9]+\/flashcards$/);
  const madeId = page.url().match(/#\/set\/([a-z0-9]+)\//)?.[1];

  await page.goto(`/#/deck/${DECK_ID}`);
  await page.getByRole('button', { name: 'Study these slides' }).last().click();
  await expect(page).toHaveURL(new RegExp(`#/set/${madeId}/flashcards$`));
  expect(await setCount(page)).toContain('3 sets');
});

test('Home: Continue shows the most recent item and its chips open modes', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: /Continue: Botany cards/ })).toBeVisible();
  await page.getByRole('button', { name: /Flashcards, learn, test, recall and fill in blanks/ }).click();
  await expect(page).toHaveURL(/#\/study$/);
  await page.goto('/#/');
  await page.getByRole('button', { name: /Nine games that drill the same cards/ }).click();
  await expect(page).toHaveURL(/#\/games$/);
  await page.goto('/#/');
  await page.getByRole('group', { name: 'Play Botany cards' }).getByRole('button', { name: 'Helix', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`#/set/${BIG_SET_ID}/helix$`));
});

test('Home: start tiles, Recent opening and Clear history', async ({ page }) => {
  await seedGamesLibrary(page);
  await page.goto('/#/');
  await page.getByRole('button', { name: /Chat about anything/ }).click();
  await expect(page).toHaveURL(/#\/ask$/);

  await page.goto('/#/');
  await page.locator('.home-recent .lead', { hasText: 'Botany quiz' }).click();
  await expect(page).toHaveURL(new RegExp(`#/quiz/${QUIZ_ID}$`));

  await page.goto('/#/');
  await page.getByRole('button', { name: /Write it down, keep it/ }).click();
  await expect(page).toHaveURL(/#\/note\/[a-z0-9]+$/);

  await page.goto('/#/');
  await page.getByRole('button', { name: /Quizlet, Anki or a sheet/ }).click();
  await expect(page).toHaveURL(/#\/library$/);

  await page.goto('/#/');
  await page.getByRole('button', { name: 'Clear history' }).click();
  await expect(page.getByRole('heading', { name: 'Recent' })).toHaveCount(0);
});

test('Home: pasting notes makes a set through the UI, and Save as note keeps a note', async ({ page }) => {
  await stubAudio(page);
  await page.goto('/#/');
  const markdown = `# Rivers\n\n${CARDS.map((c) => `- **${c.term}**: ${c.definition}`).join('\n')}`;
  await page.locator('#feedback-input').fill(markdown);
  await page.getByRole('button', { name: 'Create set' }).click();
  await expect(page).toHaveURL(/#\/set\/[a-z0-9]+$/);
  await expect(page.locator('h2.page-title')).toBeVisible();

  await page.goto('/#/');
  await page.locator('#feedback-input').fill('# Hills\n\n- **Slope**: rises gently');
  await page.getByRole('button', { name: 'Save as note' }).click();
  await expect(page).toHaveURL(/#\/note\/[a-z0-9]+$/);
});
