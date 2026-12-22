import { type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { as, fetchAs } from './fetch-as';

const DRAFT = '/p/recruitment/draft';
const BACK = `${DRAFT}/back`;
const TITLE = 'Draft · Recruitment';
const h1 = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
const map = (page: Page, n: number) => page.getByRole('region', { name: `Map of draft ${n}` });
const shortlist = (page: Page) => page.getByRole('article', { name: /turns down the whole shortlist/ });

test.beforeEach(({ context }) => as(context, 'arjun-rao'));

test('compare as a map and as lists, by keyboard, then open a step that changed', async ({ page }) => {
  await page.goto(DRAFT);
  await checkLayout(page, TITLE);
  await page.getByRole('link', { name: 'Compare with draft 1' }).press('Enter');
  await expect(h1(page, 'Recruitment: draft 1 and draft 2')).toBeVisible();
  await expect(map(page, 2).getByRole('link', { name: /, changed$/ })).toHaveCount(2);
  await expect(map(page, 1).getByRole('listitem')).toHaveCount(8);
  await checkLayout(page, TITLE);
  await page.getByRole('link', { name: 'Steps list' }).press('Enter');
  await expect(page.getByRole('list', { name: 'Steps in draft 1' })).toBeVisible();
  await checkLayout(page, TITLE);
  await page.getByRole('link', { name: 'Map', exact: true }).press('Enter');
  await map(page, 2).getByRole('link', { name: /^Check the shortlist/ }).press('Enter');
  await expect(page.getByRole('region', { name: 'Check the shortlist' })).toBeVisible();
  await expect(h1(page, 'Recruitment, draft 2')).toBeVisible();
});

test('a map that is wider than the page can be scrolled by keyboard, even without links in it', async ({ page }) => {
  await page.goto(`${DRAFT}?compare=1`);
  await map(page, 1).focus();
  await expect(map(page, 1)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => map(page, 1).evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
});

test('go back, then back again: typed words and questions are where they were', async ({ page }) => {
  await page.goto(DRAFT);
  await shortlist(page).getByRole('textbox').fill('Half an answer');
  await expect(shortlist(page).getByText(/^Saved at/)).toBeVisible();
  await page.goto(`${DRAFT}?compare=1`);
  await page.getByRole('link', { name: 'Go back to draft 1' }).click();
  await expect(page.getByText('3 of the 4 open questions come with it', { exact: false })).toBeVisible();
  await checkLayout(page, 'Go back to the previous draft · Recruitment');
  await page.getByRole('button', { name: 'Go back to draft 1' }).click();
  await expect(h1(page, 'Recruitment, draft 3')).toBeVisible();
  await expect(page.getByText('A copy of draft 1. Arjun Rao went back to it on 18 Dec.')).toBeVisible();
  await expect(page.getByText("The AI's questions (3 open)")).toBeVisible();
  await expect(page.getByRole('list', { name: 'What changed in draft 3' })).toContainText('Removed Check the shortlist.');
  await expect(shortlist(page)).toHaveCount(0);
  await checkLayout(page, TITLE);
  await page.goto('/');
  await expect(page.getByText('1 question from the AI')).toBeVisible();

  await page.goto(BACK);
  await expect(page.getByText('1 question that was set aside opens again.')).toBeVisible();
  await page.getByRole('button', { name: 'Go back to draft 2' }).click();
  await expect(h1(page, 'Recruitment, draft 4')).toBeVisible();
  await expect(shortlist(page).getByRole('textbox')).toHaveValue('Half an answer');
});

test('while a source is on hold, both sides of its pair stay on the server', async ({ page, context }) => {
  // Arjun's chat isn't in a pair, so this uses Onboarding, where Raj can say no.
  await as(context, 'raj-kumar');
  await page.goto('/p/onboarding/sources?answer=s1');
  await page
    .getByRole('region', { name: 'Can HR–IT onboarding chat be used to map Onboarding?' })
    .getByRole('button', { name: "No, don't use it" })
    .click();
  await expect(page).toHaveURL(/\/p\/onboarding\/sources$/);
  await page.goto('/p/onboarding/draft');
  await expect(page.getByText("1 difference isn't shown, because a source behind it can't be used now.")).toBeVisible();
  await checkLayout(page, 'Draft · Onboarding');
  for (const kind of ['html', 'data'] as const) {
    for (const id of ['mei-lin', 'raj-kumar'] as const) {
      const { body } = await fetchAs(context, id, '/p/onboarding/draft', kind);
      expect(body).toContain('Payroll reads new joiners');
      expect(body).not.toMatch(/five working days before|Laptop pls/);
    }
  }
});

test('a viewer and someone without access are told nothing, whatever the address', async ({ context }) => {
  const secret = /Compare with|draft 1|What changed|Book interviews|official guide/;
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', DRAFT, kind)).body).toMatch(secret);
    for (const id of ['ben-carter', 'priya-nair'] as const) {
      for (const path of [DRAFT, `${DRAFT}?compare=1`, BACK]) {
        expect((await fetchAs(context, id, path, kind)).body, `${id} ${path}`).not.toMatch(secret);
      }
    }
  }
});

test('only the owner can open the page that goes back, and not while a version is being verified', async ({ page, context }) => {
  for (const id of ['mei-lin', 'farah-aziz', 'ben-carter'] as const) {
    await as(context, id);
    await page.goto(BACK);
    await expect(h1(page, "We can't find that page"), id).toBeVisible();
  }
  await as(context, 'mei-lin');
  await page.goto('/p/onboarding/draft/back');
  await expect(page.getByText("You can't go back to draft 2 while version 1 is being verified.")).toBeVisible();
  await expect(page.getByRole('button', { name: /^Go back/ })).toHaveCount(0);
  await checkLayout(page, 'Go back to the previous draft · Onboarding');
  await page.goto('/p/onboarding/draft?compare=2');
  await checkLayout(page, 'Draft · Onboarding');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('compare and go back', async ({ page }) => {
    await page.goto(DRAFT);
    await page.getByRole('link', { name: 'Compare with draft 1' }).click();
    await page.getByRole('link', { name: 'Go back to draft 1' }).click();
    await page.getByRole('button', { name: 'Go back to draft 1' }).click();
    await expect(h1(page, 'Recruitment, draft 3')).toBeVisible();
  });
});

test('the title never breaks in the middle of a word', async ({ page }) => {
  await page.goto(`${DRAFT}?compare=1`);
  for (const width of [400, 700, 900, 1000, 1100, 1211, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const lines = await page.getByRole('heading', { level: 1 }).evaluate((h) => {
      const word = document.createRange();
      word.setStart(h.firstChild!, 0);
      word.setEnd(h.firstChild!, 'Recruitment'.length);
      return word.getClientRects().length;
    });
    expect(lines, `at ${width}px`).toBe(1);
  }
});
