import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { fetchAs } from './fetch-as';

const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);
const DRAFT = '/p/onboarding/draft';
const map = (page: Page) => page.getByRole('region', { name: 'Map' });
const box = (page: Page, name: string) => page.getByRole('region', { name });

test('by keyboard: choose a step, follow the work, and come back', async ({ page }) => {
  await page.goto(DRAFT);
  const card = map(page).getByRole('link', { name: /^Chase role and approval/ });
  await map(page).getByRole('link').first().focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(card).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Chase role and approval' })).toBeFocused();
  await box(page, 'Chase role and approval').getByRole('link', { name: 'Deliver laptop' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Deliver laptop' })).toBeFocused();
  await page.getByRole('link', { name: 'Back to the map' }).press('Enter');
  await expect(map(page).getByRole('link', { name: /^Deliver laptop/ })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Back to the map' })).toHaveCount(0);
});

test('the list works the same way', async ({ page }) => {
  await page.goto(DRAFT);
  await page.getByRole('navigation', { name: 'View' }).getByRole('link', { name: 'Steps list' }).click();
  await page.getByRole('link', { name: '4. Deliver laptop' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Deliver laptop' })).toBeFocused();
  await page.getByRole('link', { name: 'Back to the list' }).press('Enter');
  await expect(page.getByRole('link', { name: '4. Deliver laptop' })).toBeFocused();
});

for (const width of [400, 1280]) {
  test(`at ${width}px, tabbing brings each card into view, clear of the team names`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(DRAFT);
    const cards = map(page).getByRole('link');
    const check = async (i: number) => {
      await expect(cards.nth(i)).toBeFocused();
      const [frame, card] = await Promise.all([map(page).boundingBox(), cards.nth(i).boundingBox()]);
      expect(card!.x, `left of card ${i}`).toBeGreaterThanOrEqual(frame!.x + 124);
      expect(card!.x + card!.width, `right of card ${i}`).toBeLessThanOrEqual(frame!.x + frame!.width);
    };
    const total = await cards.count();
    await cards.first().focus();
    for (let i = 0; i < total; i++) {
      await check(i);
      if (i < total - 1) await page.keyboard.press('Tab');
    }
    // And back again, which scrolls the other way.
    for (let i = total - 2; i >= 0; i--) {
      await page.keyboard.press('Shift+Tab');
      await check(i);
    }
  });
}

test('every state fits and passes axe', async ({ page, context }) => {
  for (const path of [DRAFT, `${DRAFT}?view=list`, `${DRAFT}?step=chase-role`, `${DRAFT}?view=list&step=deliver-laptop`]) {
    await page.goto(path);
    await checkLayout(page, 'Draft · Onboarding');
  }
  await page.goto('/p/payroll-changes/draft');
  await checkLayout(page, 'Draft · Payroll changes');
  await as(context, 'arjun-rao');
  await page.goto('/p/recruitment/draft?step=check-shortlist');
  await checkLayout(page, 'Draft · Recruitment');
  await as(context, 'ben-carter');
  await page.goto(DRAFT);
  await expect(page.getByText(/Drafts are for people working on this process/)).toBeVisible();
  await checkLayout(page, 'Draft · Onboarding');
});

test('a very long step name stays inside its card', async ({ page }) => {
  await page.goto(DRAFT);
  const card = map(page).getByRole('link').first();
  await card.locator('span').first().evaluate((el) => (el.textContent = 'x'.repeat(60)));
  expect(await card.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
});

test('a made-up step or view shows the map', async ({ page }) => {
  await page.goto(`${DRAFT}?step=nope&view=nope`);
  await expect(map(page).getByRole('link')).toHaveCount(8);
  await expect(page.getByRole('link', { name: 'Back to the map' })).toHaveCount(0);
});

test('draft steps never reach a viewer, or someone without access', async ({ context }) => {
  const secret = /Chase role|Deliver laptop|TechSupply|hr-operations/;
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', DRAFT, kind)).body).toMatch(secret);
    for (const id of ['ben-carter', 'priya-nair'] as const) {
      for (const path of [DRAFT, `${DRAFT}?step=chase-role`, `${DRAFT}?view=list`]) {
        expect((await fetchAs(context, id, path, kind)).body, `${id} ${path}`).not.toMatch(secret);
      }
    }
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('choosing a step and switching view work', async ({ page }) => {
    await page.goto(DRAFT);
    await map(page).getByRole('link', { name: /^Chase role/ }).click();
    await expect(box(page, 'Chase role and approval')).toContainText('Waits 2 days.');
    await page.getByRole('navigation', { name: 'View' }).getByRole('link', { name: 'Steps list' }).click();
    await expect(page.getByRole('list', { name: 'Steps', exact: true }).getByRole('listitem')).toHaveCount(8);
    await page.getByRole('link', { name: 'Back to the list' }).click();
    await expect(box(page, 'Chase role and approval')).toHaveCount(0);
  });
});
