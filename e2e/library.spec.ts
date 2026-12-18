import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { type PersonId, fetchAs, withoutSwitcher } from './fetch-as';

const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);

const chips = (page: Page) => page.getByRole('navigation', { name: 'Filter processes' }).getByRole('link');
const rows = (page: Page) => page.getByRole('table', { name: 'Process list' }).locator('tbody tr');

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

const PEOPLE = ['mei-lin', 'raj-kumar', 'siti-rahman', 'daniel-ong', 'farah-aziz', 'ben-carter', 'priya-nair'];

for (const id of PEOPLE) {
  test(`${id}: chips match their rows, and every row opens the right page`, async ({ page, context }) => {
    await as(context, id);
    await page.goto('/processes');
    await checkLayout(page);

    const all = await chips(page).evaluateAll((links) =>
      links.map((a) => ({ href: a.getAttribute('href')!, text: a.textContent! })),
    );
    expect(all).toHaveLength(5);
    for (const { href, text } of all) {
      await page.goto(href);
      await expect(page.getByRole('heading', { level: 1, name: 'Processes' })).toBeVisible();
      await expect(rows(page), text).toHaveCount(Number(text.match(/\((\d+)\)/)![1]));
    }

    await page.goto('/processes');
    const links = await rows(page)
      .getByRole('link')
      .evaluateAll((found) => found.map((a) => ({ href: a.getAttribute('href')!, text: a.textContent! })));
    expect(links).toHaveLength(6);
    for (const { href, text } of links) {
      expect((await page.goto(href))!.status()).toBe(200);
      const noAccess = page.getByText("You don't have access to this process.");
      const steps = page.getByRole('list', { name: 'Process steps' });
      await expect(text === 'Request access' ? noAccess : steps, href).toBeVisible();
    }
  });
}

test('the library gives away nothing but a name and access level', async ({ context }) => {
  const get = async (path: string, id: PersonId, kind: 'html' | 'data') =>
    withoutSwitcher((await fetchAs(context, id, path, kind)).body);

  for (const kind of ['html', 'data'] as const) {
    for (const path of ['/processes', '/processes?q=cases', '/processes?show=restricted']) {
      const body = await get(path, 'mei-lin', kind);
      expect(body).toContain('Disciplinary cases');
      // Owner, approver, stage and date of Disciplinary cases.
      for (const secret of ['Daniel Ong', 'Grace Lim', 'Approved · v1', 'Yesterday', '17 Dec', '2026-12']) {
        expect(body, `${path} ${secret}`).not.toContain(secret);
      }
    }
    const priya = await get('/processes', 'priya-nair', kind);
    expect(priya).toContain('Recruitment');
    for (const secret of ['Hire to retire', 'Arjun Rao', 'Mei Lin', 'Talent']) {
      expect(priya, secret).not.toContain(secret);
    }
    // The owner does get them, so the checks above can fail.
    const daniel = await get('/processes', 'daniel-ong', kind);
    for (const shown of ['Approved · v1', 'Yesterday', 'Hire to retire']) expect(daniel).toContain(shown);
  }
});

async function combineFilters(page: Page) {
  await page.goto('/processes');
  await chips(page).filter({ hasText: 'Yours' }).click();
  await expect(page).toHaveURL('/processes?show=yours');
  await page.getByRole('searchbox', { name: 'Process, step or owner' }).fill('mei');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(rows(page)).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Process area' }).selectOption('Hire to retire');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/area=Hire/);

  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(chips(page).and(page.locator('[aria-current="true"]'))).toHaveText('Yours (2)');
    await expect(page.getByRole('searchbox')).toHaveValue('mei');
    await expect(page.getByRole('combobox', { name: 'Process area' })).toHaveValue('Hire to retire');
    await expect(rows(page)).toHaveCount(2);
  }
  await chips(page).filter({ hasText: 'All you can see' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('mei');
  await expect(page.getByRole('combobox', { name: 'Process area' })).toHaveValue('Hire to retire');
}

test('chip, search and area work together', ({ page }) => combineFilters(page));

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('chip, search and area still work together', ({ page }) => combineFilters(page));
});

test('nothing found: clearing the filters brings everything back', async ({ page }) => {
  await page.goto('/processes?show=yours&q=zzzz');
  await expect(page.getByText('No processes match.')).toBeVisible();
  await checkLayout(page);
  await page.getByRole('link', { name: 'Clear filters' }).click();
  await expect(rows(page)).toHaveCount(6);
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('switching person keeps the filter and shows their rows', async ({ page }) => {
  await page.goto('/processes?show=yours');
  await expect(rows(page)).toHaveCount(3);
  await page.getByRole('combobox', { name: /View as/ }).selectOption({ label: 'Raj Kumar, verifier' });
  await page.getByRole('button', { name: 'Switch' }).click();
  await expect(chips(page).nth(1)).toHaveText('Yours (1)');
  await expect(rows(page)).toHaveCount(1);
  await expect(page).toHaveURL('/processes?show=yours');
});

for (const query of [
  'show=nope',
  'area=%00',
  'q=%00',
  'show=yours&show=all',
  `q=${'x'.repeat(500)}`,
  'q=%3Cscript%3Ealert(1)%3C/script%3E',
  'q=(',
  'q=%25',
]) {
  test(`an odd address is handled: ${query.slice(0, 30)}`, async ({ page }) => {
    expect((await page.goto(`/processes?${query}`))!.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Processes' })).toBeVisible();
    await checkLayout(page);
  });
}

test('on a phone, the list scrolls in its own box from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await page.goto('/processes');
  const box = page.getByRole('region', { name: 'Process list' });
  await box.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect.poll(() => box.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});
