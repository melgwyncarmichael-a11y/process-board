import { type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { as, fetchAs } from './fetch-as';

const SAVINGS = '/p/onboarding/savings';
const TITLE = 'Savings · Onboarding';
const total = (page: Page, label: string) => page.locator('dl > div').filter({ hasText: label });
const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true }).click();
const h2 = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });
const saved = (page: Page) => page.getByText('Saved for everyone working on this process.');

test.beforeEach(({ context }) => as(context, 'mei-lin'));

test('from the draft: change two steps, watch the totals, save, and find them again', async ({ page }) => {
  await page.goto('/p/onboarding/draft');
  await page.getByRole('link', { name: 'Savings', exact: true }).click();
  await expect(total(page, 'Time saved a month')).toContainText('6.5 hours');
  await box(page, 'Minutes each time, what if').fill('9');
  await expect(total(page, 'Time saved a month')).toContainText('4.0 hours');

  await page.getByRole('link', { name: 'Chase role and approval' }).click();
  await expect(h2(page, 'Chase role and approval')).toBeFocused();
  await box(page, 'Minutes each time, what if').fill('10');
  // 25 x 30 minutes more than before.
  await expect(total(page, 'Time saved a month')).toContainText('16.5 hours');
  await save(page);
  await expect(saved(page)).toBeVisible();
  await expect(page.getByText('Not saved', { exact: true })).toHaveCount(0);

  await page.goto(SAVINGS);
  await expect(total(page, 'Time saved a month')).toContainText('16.5 hours');
  await page.goto('/');
  await expect(page.getByText('changed the savings numbers of Onboarding')).toBeVisible();
});

test('two people save at once: the second is told and keeps their numbers', async ({ page, context }) => {
  await page.goto(SAVINGS);
  await box(page, 'Minutes each time, today').fill('14');
  await as(context, 'farah-aziz');
  const other = await context.newPage();
  await other.goto(SAVINGS);
  await box(other, 'Minutes each time, today').fill('20');
  await save(other);
  await expect(saved(other)).toBeVisible();

  await as(context, 'mei-lin');
  await save(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Farah Aziz changed the numbers' })).toBeVisible();
  await expect(box(page, 'Minutes each time, today')).toHaveValue('14');
  await checkLayout(page, TITLE);
  await page.getByRole('button', { name: 'Undo my changes' }).click();
  await expect(box(page, 'Minutes each time, today')).toHaveValue('20');
});

test('a verifier can try a change, but not save it', async ({ page, context }) => {
  await as(context, 'raj-kumar');
  await page.goto(SAVINGS);
  await box(page, 'Minutes each time, what if').fill('9');
  await expect(total(page, 'Time saved a month')).toContainText('4.0 hours');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(total(page, 'Time saved a month')).toContainText('6.5 hours');
});

test('viewers and people without access are sent no numbers', async ({ context }) => {
  const secret = /hourlyCost|minutesToFix|wrongIn100|setAside|a best guess/i;
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', SAVINGS, kind)).body).toMatch(secret);
    for (const id of ['ben-carter', 'priya-nair'] as const) {
      expect((await fetchAs(context, id, SAVINGS, kind)).body, `${id} ${kind}`).not.toMatch(secret);
    }
  }
});

test('by keyboard: a wrong number is named, and Enter saves', async ({ page }) => {
  await page.goto(`${SAVINGS}?step=plan-first-week`);
  await box(page, 'Minutes each time, today').focus();
  await page.keyboard.type('60');
  await page.keyboard.press('Enter');
  await expect(box(page, 'Goes wrong, out of 100, today')).toBeFocused();
  await expect(box(page, 'Goes wrong, out of 100, today')).toHaveAccessibleDescription(/Put in a number/);
  await checkLayout(page, TITLE);
  await box(page, 'Goes wrong, out of 100, today').focus();
  await page.keyboard.type('0');
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.type('0');
  }
  await page.keyboard.press('Enter');
  await expect(saved(page)).toBeVisible();
  await expect(page.getByText('8 of 8 steps have numbers.')).toBeVisible();
});

test('every state fits and passes axe', async ({ page, context }) => {
  test.slow();
  await page.goto(SAVINGS);
  await checkLayout(page, TITLE);
  await box(page, 'Minutes each time, what if').fill('1,000,000');
  await box(page, 'Goes wrong, out of 100, what if').fill('100');
  await expect(page.getByText(/These changes cost SGD/)).toBeVisible();
  await checkLayout(page, TITLE);
  await as(context, 'ben-carter');
  await page.goto(SAVINGS);
  await checkLayout(page, TITLE);
  await as(context, 'arjun-rao');
  await page.goto('/p/recruitment/savings');
  await expect(page.getByText('No numbers yet. Start with the step that takes the most time.')).toBeVisible();
  await checkLayout(page, 'Savings · Recruitment');
  await as(context, 'mei-lin');
  await page.goto('/p/payroll-changes/savings');
  await expect(page.getByRole('link', { name: 'Go to the draft' })).toBeVisible();
  await checkLayout(page, 'Savings · Payroll changes');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a wrong number comes back as typed, and a right one is saved', async ({ page }) => {
    await page.goto(SAVINGS);
    await box(page, 'Minutes each time, what if').fill('lots');
    await save(page);
    await expect(box(page, 'Minutes each time, what if')).toHaveValue('lots');
    await expect(page.getByText('What if: Use a number from 0 to 1,000,000, such as 12 or 12.50.')).toBeVisible();
    await box(page, 'Minutes each time, what if').fill('9');
    await save(page);
    await expect(saved(page)).toBeVisible();
    await page.goto(SAVINGS);
    await expect(total(page, 'Time saved a month')).toContainText('4.0 hours');
  });
});
