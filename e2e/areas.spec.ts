import AxeBuilder from '@axe-core/playwright';
import { type Locator, type Page, expect, test } from '@playwright/test';
import { fetchAs } from './fetch-as';

const cards = (page: Page) => page.getByRole('list', { name: 'Process areas' });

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

const linksIn = (within: Locator) =>
  within
    .getByRole('link')
    .evaluateAll((all) => all.map((a) => ({ href: a.getAttribute('href')!, text: a.textContent! })));

for (const [id, areas, processes, tasks] of [
  ['mei-lin', 3, 5, 3],
  ['raj-kumar', 2, 2, 1],
  ['siti-rahman', 2, 2, 1],
  ['daniel-ong', 2, 4, 0],
  ['farah-aziz', 2, 3, 0],
  ['ben-carter', 2, 3, 0],
  ['priya-nair', 2, 2, 1],
] as const) {
  test(`${id}: cards match the library, and every link opens its page`, async ({ page, context }) => {
    await context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);
    await page.goto('/areas');
    await checkLayout(page);

    const areaLinks = await linksIn(cards(page));
    const rowLinks = await linksIn(page.getByRole('table', { name: 'Processes' }));
    const taskLinks = await linksIn(page.getByRole('list', { name: 'Needs you' }));
    expect([areaLinks.length, rowLinks.length, taskLinks.length]).toEqual([areas, processes, tasks]);

    // Red only when something needs this person.
    const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Needs you' }) }).last();
    await expect(panel).toHaveCSS('border-top-color', tasks > 0 ? 'rgb(228, 0, 43)' : 'rgb(17, 17, 17)');

    for (const { href, text } of areaLinks) {
      await page.goto(href);
      const rows = page.getByRole('table', { name: 'Process list' }).locator('tbody tr');
      await expect(rows, text).toHaveCount(Number(text.match(/You can open (\d+)/)![1]));
    }
    for (const { href } of [...rowLinks, ...taskLinks]) {
      expect((await page.goto(href))!.status(), href).toBe(200);
      await expect(page.getByRole('list', { name: 'Process steps' }), href).toBeVisible();
    }
  });
}

test('process areas never hint at a process someone cannot see', async ({ context }) => {
  for (const kind of ['html', 'data'] as const) {
    const priya = (await fetchAs(context, 'priya-nair', '/areas', kind)).body;
    expect(priya).toContain('Hire to retire');
    for (const secret of ['Recruitment', 'Payroll changes', 'Arjun Rao', 'Disciplinary', 'Not started']) {
      expect(priya, secret).not.toContain(secret);
    }
    const mei = (await fetchAs(context, 'mei-lin', '/areas', kind)).body;
    for (const secret of ['Disciplinary', 'Grace Lim']) expect(mei, secret).not.toContain(secret);
    // The owner does get it, so the checks above can fail.
    expect((await fetchAs(context, 'daniel-ong', '/areas', kind)).body).toContain('Disciplinary cases');
  }
});

test('for Priya, an area with only hidden processes looks like an empty one', async ({ page, context }) => {
  await context.addCookies([{ name: 'demo_person', value: 'priya-nair', url: 'http://localhost:3100' }]);
  await page.goto('/areas');
  const html = await cards(page)
    .getByRole('listitem')
    .evaluateAll((all) => all.slice(0, 2).map((li) => li.innerHTML));
  expect(html[0].replace('Hire to retire', 'AREA')).toBe(html[1].replace('Order to cash', 'AREA'));
});

test('switching person updates the cards', async ({ page }) => {
  await page.goto('/areas');
  await expect(cards(page)).toContainText('You can open 3 of 5 processes');
  await page.getByRole('combobox', { name: /View as/ }).selectOption({ label: 'Priya Nair, no access' });
  await page.getByRole('button', { name: 'Switch' }).click();
  await expect(cards(page)).not.toContainText('You can open 3 of 5 processes');
  await expect(cards(page).getByRole('link')).toHaveCount(2);
  await expect(page).toHaveURL('/areas');
});

test('the area in the breadcrumb opens the filtered library', async ({ page }) => {
  await page.goto('/p/expense-claims');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Record to report' }).click();
  await expect(page).toHaveURL('/processes?area=Record+to+report');
  await expect(page.getByRole('combobox', { name: 'Process area' })).toHaveValue('Record to report');
  await expect(page.getByRole('table', { name: 'Process list' }).locator('tbody tr')).toHaveCount(1);
});
