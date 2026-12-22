import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { fetchAs } from './fetch-as';

const BASE = 'http://localhost:3100';
const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: BASE }]);

async function checkLayout(page: Page) {
  for (const width of [400, 700, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `sideways scroll at ${width}px`).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  }
}

for (const [id, name, summary, tasks] of [
  ['mei-lin', 'Mei', '3 things need you. 1 is blocking someone else.', 3],
  ['raj-kumar', 'Raj', '1 thing needs you.', 1],
  ['siti-rahman', 'Siti', '1 thing needs you. It is blocking someone else.', 1],
  ['priya-nair', 'Priya', '1 thing needs you.', 1],
  ['daniel-ong', 'Daniel', 'Nothing needs you.', 0],
  ['farah-aziz', 'Farah', 'Nothing needs you.', 0],
  ['ben-carter', 'Ben', 'Nothing needs you.', 0],
] as const) {
  test(`${name}'s Home fits them, and every task opens`, async ({ page, context }) => {
    await as(context, id);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: `Good morning, ${name}` })).toBeVisible();
    await expect(page.getByText(summary, { exact: true })).toBeVisible();
    await checkLayout(page);

    const links = page.getByRole('table').getByRole('link');
    await expect(links).toHaveCount(tasks);
    const hrefs = await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
    for (const href of hrefs) {
      expect((await page.goto(href))!.status(), href).toBe(200);
      await expect(page.getByRole('list', { name: 'Process steps' }), href).toBeVisible();
    }
  });
}

test('Home and search never hint at a process someone cannot see', async ({ context }) => {
  for (const kind of ['html', 'data'] as const) {
    for (const path of ['/', '/?q=disciplinary', '/?q=grace', '/?q=daniel']) {
      for (const id of ['mei-lin', 'priya-nair'] as const) {
        const { body } = await fetchAs(context, id, path, kind);
        expect(body, path).not.toContain('Disciplinary cases');
        expect(body, path).not.toContain('Grace Lim');
      }
    }
    // The owner does get them, so the checks above can fail.
    expect((await fetchAs(context, 'daniel-ong', '/', kind)).body).toContain('Grace Lim');
    expect((await fetchAs(context, 'daniel-ong', '/?q=disciplinary', kind)).body).toContain('Disciplinary cases');
  }
});

test('search works from the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search processes, steps and people' }).focus();
  await page.keyboard.type('payroll');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/?q=payroll');
  await expect(page.getByRole('heading', { level: 1, name: 'Results for “payroll”' })).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveValue('payroll');
  await expect(page.getByRole('link', { name: /Add to payroll/ })).toBeVisible();
  await checkLayout(page);
  await page.getByRole('link', { name: 'Clear search' }).click();
  await expect(page.getByRole('heading', { name: 'Good morning, Mei' })).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('search still works', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('laptop');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByRole('heading', { name: 'Steps (3)' })).toBeVisible();
  });
});

for (const q of ['%20%20', 'a', '%3Cscript%3Ealert(1)%3C/script%3E', 'x'.repeat(500), '(', '%25', 'a&q=payroll']) {
  test(`an odd search is handled: ${q.slice(0, 30)}`, async ({ page }) => {
    const response = await page.goto(`/?q=${q}`);
    expect(response!.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await checkLayout(page);
  });
}

test('on a phone, the tasks table scrolls in its own box from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await page.goto('/');
  const box = page.getByRole('region', { name: 'Your tasks' });
  await box.focus();
  await expect(box).toBeFocused();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect.poll(() => box.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});
