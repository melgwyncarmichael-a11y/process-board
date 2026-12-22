import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { as, fetchAs } from './fetch-as';

const DRAFT = '/p/recruitment/draft';
const SOURCES = '/p/recruitment/sources';
const TITLE = 'Draft · Recruitment';
const card = (page: Page, name: RegExp) => page.getByRole('article', { name });
const box = (page: Page, name: RegExp) => card(page, name).getByRole('textbox', { name: 'Your answer' });
const heading = (page: Page, words: string) => page.getByRole('heading', { level: 2, name: words, exact: true });
const open = (n: number) => `The AI's questions (${n} open)`;
const SHORTLIST = /turns down the whole shortlist/;
const BUDGET = /The guide says the budget/;
const SALARY = /Who decides the salary/;
const COMPANY = /TalentCheck/;

async function answer(page: Page, name: RegExp, words: string, left: string) {
  await box(page, name).fill(words);
  await card(page, name).getByRole('button', { name: 'Send answer' }).click();
  await expect(heading(page, left)).toBeVisible();
}

/** Arjun answers for his own words in the shortlisting chat. */
async function arjunSays(page: Page, context: BrowserContext, words: string) {
  await as(context, 'arjun-rao');
  await page.goto(`${SOURCES}?answer=s4`);
  await page.getByRole('button', { name: words }).click();
  await expect(page).toHaveURL(new RegExp(`${SOURCES}$`));
}

test.beforeEach(({ context }) => as(context, 'arjun-rao'));

test('typed words are still there after a reload, and nobody else is sent them', async ({ page, context }) => {
  await page.goto(DRAFT);
  await box(page, SHORTLIST).fill('Talent tries once more');
  await expect(card(page, SHORTLIST).getByText(/^Saved at \d\d:\d\d\. Only you can see this/)).toBeVisible();
  await page.reload();
  await expect(box(page, SHORTLIST)).toHaveValue('Talent tries once more');
  await checkLayout(page, TITLE);
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'arjun-rao', DRAFT, kind)).body).toContain('Talent tries once more');
    for (const id of ['mei-lin', 'farah-aziz', 'daniel-ong', 'ben-carter', 'priya-nair'] as const) {
      expect((await fetchAs(context, id, DRAFT, kind)).body, id).not.toContain('Talent tries once more');
    }
  }
});

test("the owner, who could answer it too, is not sent what someone else has typed", async ({ page, context }) => {
  await as(context, 'mei-lin');
  await page.goto(DRAFT);
  await box(page, BUDGET).fill('The advert often goes first');
  await expect(card(page, BUDGET).getByText(/^Saved at/)).toBeVisible();
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', DRAFT, kind)).body).toContain('The advert often goes first');
    const owner = await fetchAs(context, 'arjun-rao', `${DRAFT}?answer=q1`, kind);
    expect(owner.body).not.toContain('The advert often goes first');
  }
});

test('passed on, then answered: every count follows', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByText('2 questions from the AI')).toBeVisible();
  await page.goto(DRAFT);
  await card(page, SHORTLIST).getByRole('link', { name: 'Ask someone else' }).click();
  await expect(card(page, SHORTLIST).getByRole('combobox')).toHaveValue('farah-aziz');
  await checkLayout(page, TITLE);
  await card(page, SHORTLIST).getByRole('button', { name: 'Ask them' }).click();
  await expect(card(page, SHORTLIST)).toContainText('For Farah Aziz');
  await expect(heading(page, open(4))).toBeFocused();
  await page.goto('/');
  await expect(page.getByText('1 question from the AI')).toBeVisible();

  await as(context, 'farah-aziz');
  await page.goto('/');
  await page.getByRole('row', { name: /1 question from the AI/ }).getByRole('link').click();
  await expect(page).toHaveURL(/#q-q3$/);
  await answer(page, SHORTLIST, 'The advert goes up again.\nThen we call the agency.', open(3));
  await expect(page.getByText('1 question answered in draft 2')).toBeVisible();
  await page.goto('/areas');
  const row = page.getByRole('table', { name: 'Processes' }).getByRole('row', { name: /^Recruitment/ });
  await expect(row.getByRole('cell').nth(3)).toHaveText('3');
  await page.goto(`${DRAFT}?step=check-shortlist`);
  const step = page.getByRole('region', { name: 'Check the shortlist' });
  await expect(step.getByRole('list', { name: 'Answers for the next draft' })).toContainText('Then we call the agency.');
  await expect(step).not.toContainText('has a question');
  await checkLayout(page, TITLE);
});

test('an outside company goes on the list on Sources, and comes off if the answer changes', async ({ page }) => {
  await page.goto(DRAFT);
  await card(page, COMPANY).getByRole('button', { name: 'Yes, add it' }).click();
  await expect(heading(page, open(3))).toBeFocused();
  await page.goto(SOURCES);
  const companies = page.getByRole('region', { name: 'Outside companies' });
  await expect(companies).toContainText('TalentCheck');
  await page.goto(DRAFT);
  await page.getByText('1 question answered in draft 2').click();
  await page.getByRole('button', { name: /^Change my answer/ }).click();
  await expect(heading(page, open(4))).toBeVisible();
  await page.goto(SOURCES);
  await expect(companies).not.toContainText('TalentCheck');
});

test('the owner can answer them all, and then nothing is marked', async ({ page }) => {
  await page.goto(DRAFT);
  await answer(page, SHORTLIST, 'Talent tries again', open(3));
  await card(page, COMPANY).getByRole('button', { name: /^No/ }).click();
  await expect(heading(page, open(2))).toBeVisible();
  await card(page, BUDGET).getByRole('link', { name: 'Answer it yourself' }).click();
  await answer(page, BUDGET, 'The advert often goes first', open(1));
  await card(page, SALARY).getByRole('link', { name: 'Answer it yourself' }).click();
  await answer(page, SALARY, 'The hiring manager', "The AI's questions");
  await expect(page.getByText('No questions left. The answers go into the next draft.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Map' }).getByText('?', { exact: true })).toHaveCount(0);
  await page.getByText('4 questions answered in draft 2').click();
  await checkLayout(page, TITLE);
});

test('while a source is on hold, the question it is behind is not sent to anyone', async ({ page, context }) => {
  await arjunSays(page, context, "No, don't use it");
  await page.goto(DRAFT);
  await expect(heading(page, open(3))).toBeVisible();
  await expect(page.getByText("1 question is paused, because a source it rests on can't be used now.")).toBeVisible();
  await checkLayout(page, TITLE);
  for (const kind of ['html', 'data'] as const) {
    for (const id of ['arjun-rao', 'mei-lin', 'farah-aziz'] as const) {
      expect((await fetchAs(context, id, DRAFT, kind)).body, id).not.toMatch(/whole shortlist|too junior/);
    }
  }
  await arjunSays(page, context, 'Yes, use it');
  await page.goto(DRAFT);
  await expect(heading(page, open(4))).toBeVisible();
});

test('consent taken back while someone types: told why, and the words stay', async ({ page, context }) => {
  await page.goto(DRAFT);
  const other = await context.newPage();
  await box(page, SHORTLIST).fill('Talent tries');
  await expect(card(page, SHORTLIST).getByText(/^Saved at/)).toBeVisible();
  await arjunSays(other, context, "No, don't use it");
  await box(page, SHORTLIST).fill('Talent tries again');
  await card(page, SHORTLIST).getByRole('button', { name: 'Send answer' }).click();
  await expect(card(page, SHORTLIST).getByText(/^This question is paused/)).toBeVisible();
  await expect(box(page, SHORTLIST)).toHaveValue('Talent tries again');
  await checkLayout(page, TITLE);
});

test('offline: says so, keeps the words, and saves when back', async ({ page, context }) => {
  await page.goto(DRAFT);
  await context.setOffline(true);
  await box(page, SHORTLIST).fill('Talent tries');
  await expect(card(page, SHORTLIST).getByText(/^Not saved yet/)).toBeVisible();
  await context.setOffline(false);
  await box(page, SHORTLIST).press('End');
  await box(page, SHORTLIST).pressSequentially(' again');
  await expect(card(page, SHORTLIST).getByText(/^Saved at/)).toBeVisible();
});

test('by keyboard: from the step to its question, and from passing it on back again', async ({ page }) => {
  await page.goto(`${DRAFT}?step=check-shortlist`);
  await page.getByRole('link', { name: 'The AI has a question about this step.' }).press('Enter');
  await expect(page).toHaveURL(/step=check-shortlist#q-q3$/);
  await card(page, SHORTLIST).getByRole('link', { name: 'Ask someone else' }).press('Enter');
  const title = card(page, SHORTLIST).getByRole('heading', { level: 3 });
  await expect(title).toBeFocused();
  await card(page, SHORTLIST).getByRole('link', { name: 'Keep it' }).press('Enter');
  await expect(box(page, SHORTLIST)).toBeVisible();
  await expect(title).toBeFocused();
  await box(page, SHORTLIST).press('Tab');
  await page.keyboard.press('Enter');
  await expect(card(page, SHORTLIST).getByText('Write your answer first.')).toBeVisible();
  await expect(box(page, SHORTLIST)).toBeFocused();
});

test('a viewer and someone without access are sent no questions or answers', async ({ context }) => {
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', DRAFT, kind)).body).toMatch(/whole shortlist/);
    for (const id of ['ben-carter', 'priya-nair'] as const) {
      expect((await fetchAs(context, id, DRAFT, kind)).body, id).not.toMatch(/whole shortlist|TalentCheck|too junior/);
    }
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('save for later, send, pass on and change an answer', async ({ page }) => {
    await page.goto(`${DRAFT}?view=list`);
    await box(page, SHORTLIST).fill('Half an answer');
    await card(page, SHORTLIST).getByRole('button', { name: 'Save for later' }).click();
    await expect(box(page, SHORTLIST)).toHaveValue('Half an answer');
    await expect(page).toHaveURL(/view=list/);
    await answer(page, SHORTLIST, 'A whole answer', open(3));
    await page.getByText('1 question answered in draft 2').click();
    await page.getByRole('button', { name: /^Change my answer/ }).click();
    await expect(box(page, SHORTLIST)).toHaveValue('A whole answer');
    await card(page, SHORTLIST).getByRole('link', { name: 'Ask someone else' }).click();
    await card(page, SHORTLIST).getByRole('button', { name: 'Ask them' }).click();
    await expect(card(page, SHORTLIST)).toContainText('For Farah Aziz');
    await box(page, SHORTLIST).waitFor({ state: 'detached' });
  });
});
