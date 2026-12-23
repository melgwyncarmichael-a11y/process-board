import { type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { as, fetchAs } from './fetch-as';

const DRAFT = '/p/recruitment/draft';
const TITLE = 'Draft · Recruitment';
/** Longer than the simulated AI takes. */
const READY = { timeout: 25_000 };
const h1 = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
const card = (page: Page, name: RegExp) => page.getByRole('article', { name });
const shortlist = /turns down the whole shortlist/;
const making = (page: Page, n = 3) => page.getByRole('region', { name: `The AI is making draft ${n}` });

async function answer(page: Page, name: RegExp, words: string) {
  await card(page, name).getByRole('textbox').fill(words);
  await card(page, name).getByRole('button', { name: 'Send answer' }).click();
  await expect(card(page, name).getByRole('textbox')).toHaveCount(0);
}
const make = (page: Page) => page.getByRole('button', { name: /^Make draft \d$/ }).click();

test.beforeEach(({ context }) => as(context, 'arjun-rao'));

test('answer every question, make draft 3, and find the outside company on the map', async ({ page, context }) => {
  test.slow();
  await page.goto(DRAFT);
  await answer(page, shortlist, 'Talent searches further.');
  await page.getByRole('button', { name: 'Yes, add it' }).click();
  await expect(page.getByText("The AI's questions (2 open)")).toBeVisible();
  await checkLayout(page, TITLE);
  await as(context, 'mei-lin');
  await page.goto(DRAFT);
  await answer(page, /Which one really happens/, 'The budget comes later for urgent roles.');
  await answer(page, /Who decides the salary/, 'The hiring manager.');
  await expect(page.getByRole('button', { name: /^Make draft/ })).toHaveCount(0);

  await as(context, 'arjun-rao');
  await page.goto(DRAFT);
  await expect(page.getByText('4 new answers go into it.')).toBeVisible();
  await page.getByRole('button', { name: 'Make draft 3' }).press('Enter');
  await expect(making(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The AI is making draft 3' })).toBeFocused();
  await expect(page.getByText('Reading Job advert template, 2 of 9 sources.')).toBeVisible();
  await expect(h1(page, 'Recruitment, draft 3')).toBeVisible(READY);
  await expect(page.getByRole('status').filter({ hasText: 'Draft 3 is ready.' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'What changed in draft 3' })).toHaveText(
    'Added Send the test score, done by TalentCheck, an outside company.',
  );
  await expect(page.getByText("4 answers went into it. They're on their steps.")).toBeVisible();
  await expect(page.getByText('The AI has no questions about this draft.')).toBeVisible();
  await checkLayout(page, TITLE);
  await page.getByRole('link', { name: /^Make the offer ?, HR/ }).click();
  await expect(page.getByRole('list', { name: 'Answers this draft used' })).toContainText('The hiring manager.');
  await page.goto('/');
  await expect(page.getByText('drafted Recruitment draft 3 from 9 sources')).toBeVisible();
});

test('words being typed, and the place in them, survive the new draft', async ({ page }) => {
  await as(page.context(), 'mei-lin');
  await page.goto(DRAFT);
  await answer(page, /Which one really happens/, 'It depends.');
  await as(page.context(), 'arjun-rao');
  await page.goto(DRAFT);
  await make(page);
  await expect(making(page)).toBeVisible();
  const box = card(page, shortlist).getByRole('textbox');
  await box.fill('Half an answer');
  await box.press('ArrowLeft');
  await expect(h1(page, 'Recruitment, draft 3')).toBeVisible(READY);
  await expect(box).toBeFocused();
  const saved = page.waitForResponse((r) => r.request().method() === 'POST');
  await page.keyboard.type('!');
  await expect(box).toHaveValue('Half an answe!r');
  await saved;
  await page.reload();
  await expect(box).toHaveValue('Half an answe!r');
});

test('it fails: keep the draft, then fail again and try again', async ({ page }) => {
  test.slow();
  await page.goto(DRAFT);
  await answer(page, shortlist, 'Talent searches further.');
  const fail = page.getByRole('checkbox', { name: /stop partway/ });
  await fail.check();
  await make(page);
  await expect(making(page)).toBeVisible();
  await checkLayout(page, TITLE);
  const failed = page.getByRole('region', { name: "Draft 3 didn't finish" });
  await expect(failed).toBeVisible(READY);
  await expect(h1(page, 'Recruitment, draft 2')).toBeVisible();
  await checkLayout(page, TITLE);
  await failed.getByRole('button', { name: 'Keep draft 2' }).click();
  await expect(failed).toHaveCount(0);
  await expect(page.getByText('1 new answer goes into it.')).toBeVisible();

  await fail.check();
  await make(page);
  await failed.getByRole('button', { name: 'Try again' }).click(READY);
  await expect(h1(page, 'Recruitment, draft 3')).toBeVisible(READY);
});

test('Payroll changes: from the Sources page to a first draft', async ({ page, context }) => {
  await as(context, 'mei-lin');
  await page.goto('/p/payroll-changes/sources');
  await checkLayout(page, 'Sources · Payroll changes');
  await page.getByRole('button', { name: 'Read sources and draft the workflow' }).click();
  await expect(making(page, 1)).toBeVisible();
  await expect(h1(page, 'Payroll changes, draft 1')).toBeVisible(READY);
  await expect(page.getByText('Draft 1 is ready.')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Pay people ?, Payroll/ })).toBeVisible();
  await checkLayout(page, 'Draft · Payroll changes');
});

test('a viewer and someone without access are told nothing, before, during or after', async ({ page, context }) => {
  await page.goto(DRAFT);
  await answer(page, shortlist, 'Talent searches further.');
  const secret = /making draft|Make draft|draft 3|can and can|Reading |Hiring guide|didn.{1,6}t finish/;
  const check = async () => {
    for (const kind of ['html', 'data'] as const) {
      for (const id of ['ben-carter', 'priya-nair'] as const) {
        for (const path of [DRAFT, '/p/recruitment/sources']) {
          expect((await fetchAs(context, id, path, kind)).body, `${id} ${path}`).not.toMatch(secret);
        }
      }
    }
  };
  await check();
  await as(context, 'arjun-rao');
  await make(page);
  await expect(making(page)).toBeVisible();
  await check();
  // The same data, for someone who may see it.
  expect((await fetchAs(context, 'mei-lin', DRAFT, 'data')).body).toMatch(/Reading |Drawing/);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('make a draft, and check again', async ({ page }) => {
    await as(page.context(), 'mei-lin');
    await page.goto('/p/payroll-changes/sources');
    await page.getByRole('button', { name: 'Read sources and draft the workflow' }).click();
    await expect(making(page, 1)).toBeVisible();
    await expect(async () => {
      await page.getByRole('link', { name: 'Check again' }).click({ timeout: 1000 });
      await expect(h1(page, 'Payroll changes, draft 1')).toBeVisible({ timeout: 500 });
    }).toPass(READY);
  });
});
