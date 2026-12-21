import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';

const ROUTES: [path: string, heading: string][] = [
  ['/', 'Good morning, Mei'],
  ['/processes', 'Processes'],
  ['/processes/new', 'Map a new process'],
  ['/groups', 'Groups'],
  ['/groups/new', 'Make a group'],
  ['/groups/new-starters-sample', 'New starters'],
  ['/groups/new-starters-sample/processes', 'Choose processes'],
  ['/groups/new-starters-sample/settings', 'Group settings'],
  ['/areas', 'Harbourline Services'],
  ['/sources', 'Sources library'],
  ['/settings', 'Settings and access'],
  ['/p/onboarding', 'Onboarding'],
  ['/p/onboarding/access', 'Who can see and change Onboarding'],
  ['/p/onboarding/sources', 'What happens today?'],
  ['/p/onboarding/draft', 'Onboarding, draft 3'],
  ['/p/onboarding/verify', 'Send Onboarding for verification'],
  ['/p/onboarding/v/1/automate', 'Where automation could fit'],
  ['/p/payroll-changes', 'Payroll changes'],
  ['/p/payroll-changes/access', 'Who can see and change Payroll changes'],
  ['/p/payroll-changes/sources', 'What happens today?'],
  ['/p/payroll-changes/draft', 'Payroll changes: no draft yet'],
  ['/p/payroll-changes/verify', 'Send Payroll changes for verification'],
  ['/p/expense-claims/v/2/automate', 'Where automation could fit'],
  ['/p/disciplinary-cases', 'Disciplinary cases'],
];

const WIDTHS = [400, 700, 1280];

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [path, heading] of ROUTES) {
  test(`${path} opens, is accessible and fits every width`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
    // An icon never stands alone: it's hidden from screen readers, with a word beside it.
    const bare = await page
      .locator('svg')
      .evaluateAll(
        (all) =>
          all.filter((s) => s.getAttribute('aria-hidden') !== 'true' || !s.parentElement!.textContent!.trim()).length,
      );
    expect(bare).toBe(0);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      expect(await overflow(page), `sideways scroll at ${width}px`).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    }
  });
}

test('a long process name wraps at 400px', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await page.goto('/p/onboarding');
  for (const name of ['A very long process name '.repeat(4).slice(0, 80), 'x'.repeat(80)]) {
    await page.evaluate((text) => {
      document.querySelector('h1')!.textContent = text;
      document.querySelector('nav[aria-label="Breadcrumb"]')!.lastChild!.textContent = ` / ${text}`;
    }, name);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
});

test('Automate stays locked until the version is approved', async ({ page }) => {
  await page.goto('/p/onboarding/v/1/automate');
  await expect(page.getByText('Automation ideas open once version 1 is approved.')).toBeVisible();
  await expect(page.getByText('Waiting for verification: 3 of 4 people done.')).toBeVisible();
});

for (const path of [
  '/p/nope',
  '/p/nope/draft',
  '/p/onboarding/v/99/automate',
  '/p/onboarding/v/01/automate',
  '/p/onboarding/v/abc/automate',
  '/p/payroll-changes/v/1/automate',
]) {
  test(`${path} is not found`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response!.status()).toBe(404);
    await expect(page.getByRole('heading', { name: "We can't find that page" })).toBeVisible();
  });
}

test('keyboard focus is visible, and the skip link comes first', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const menu = ['Home', 'Processes', 'New starters', 'All groups', 'Process areas', 'Sources library', 'Settings and access'];
  for (const name of menu) {
    await page.keyboard.press('Tab');
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('outline-color', 'rgb(255, 255, 255)');
    await expect(link).toHaveCSS('outline-style', 'solid');
    await expect(link).toHaveCSS('outline-width', '3px');
  }
});

test('step titles line up, including the current one', async ({ page }) => {
  await page.goto('/p/onboarding');
  const tops = await page
    .getByRole('list', { name: 'Process steps' })
    .getByRole('listitem')
    .evaluateAll((items) => items.map((li) => li.querySelector('span')!.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
});

for (const [path, title] of [
  ['/', 'Process board'],
  ['/processes', 'Processes · Process board'],
  ['/processes/new', 'Map a new process · Process board'],
  ['/groups', 'Groups · Process board'],
  ['/groups/new', 'Make a group · Process board'],
  ['/groups/people-cases-sample', 'Page not found · Process board'],
  ['/groups/people-cases-sample/settings', 'Page not found · Process board'],
  ['/areas', 'Process areas · Process board'],
  ['/p/onboarding', 'Onboarding · Process board'],
  ['/p/onboarding/access', 'Access · Onboarding · Process board'],
  ['/p/onboarding/sources', 'Sources · Onboarding · Process board'],
  ['/p/onboarding/draft', 'Draft · Onboarding · Process board'],
  ['/p/onboarding/verify', 'Verify · Onboarding · Process board'],
  ['/p/onboarding/v/1/automate', 'Automate · Onboarding · Process board'],
  ['/p/disciplinary-cases', 'Disciplinary cases · Process board'],
  ['/p/disciplinary-cases/draft', 'Disciplinary cases · Process board'],
  ['/p/disciplinary-cases/v/9/automate', 'Disciplinary cases · Process board'],
  ['/p/nope/draft', 'Page not found · Process board'],
  ['/p/onboarding/v/99/automate', 'Page not found · Process board'],
  ['/nowhere', 'Page not found · Process board'],
]) {
  test(`${path} has its own tab title`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  });
}

test('long names wrap inside buttons and steps', async ({ page }) => {
  await page.goto('/p/onboarding/v/1/automate');
  await page.evaluate((text) => {
    document.querySelector('main a.btn')!.textContent = text;
    document.querySelectorAll('ol li span:nth-child(2)')[3].textContent = text;
  }, 'x'.repeat(80));
  for (const width of [400, 800]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const spill = await page
      .getByRole('list', { name: 'Process steps' })
      .getByRole('listitem')
      .evaluateAll((items) => items.some((li) => li.scrollWidth > li.clientWidth));
    expect(spill).toBe(false);
  }
});
