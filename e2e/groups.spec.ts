import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { fetchAs } from './fetch-as';

const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);
const main = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
const MINE = '/groups/new-starters-sample';
const HIDDEN = '/groups/people-cases-sample';

async function checkLayout(page: Page) {
  // After a click, Next.js shows the page a moment before it sets the tab title.
  await expect(page).toHaveTitle(/ · Process board$|^Process board$/);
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

async function makeGroup(page: Page, name: string) {
  await page.goto('/groups/new');
  await page.getByRole('textbox', { name: 'What is the group called?' }).fill(name);
  await page.getByRole('combobox', { name: 'Which process area is it in?' }).selectOption('Hire to retire');
  await page.getByRole('button', { name: 'Make group' }).click();
  await expect(heading(page, name)).toBeVisible();
}

test('Mei opens her group from the sidebar and maps a process in it', async ({ page }) => {
  await page.goto('/');
  await main(page).getByRole('link', { name: 'New starters' }).click();
  await expect(heading(page, 'New starters')).toBeVisible();
  await expect(main(page).locator('[aria-current="page"]')).toHaveText('New starters');
  await expect(page).toHaveTitle('New starters · Process board');

  await page.getByRole('link', { name: 'Map a new process' }).click();
  await expect(page.getByRole('combobox', { name: 'Which group is it in?' })).toHaveValue('new-starters-sample');
  await page.getByRole('textbox', { name: 'What is the process called?' }).fill('Welcome lunch');
  await page.getByRole('button', { name: 'Create and add sources' }).click();
  await expect(page).toHaveURL('/p/welcome-lunch/sources');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'New starters' }).click();
  await expect(page.getByRole('row', { name: /Welcome lunch/ })).toBeVisible();
  await expect(page.getByText('3 processes you can open · 2 adding sources · 1 being verified')).toBeVisible();
});

test('Raj sees the group without the restricted process', async ({ page, context }) => {
  await as(context, 'raj-kumar');
  const response = await page.goto(MINE);
  await expect(page.getByRole('row', { name: /Onboarding/ })).toBeVisible();
  expect(await response!.text()).not.toContain('Payroll changes');
  expect((await page.goto(`${MINE}/settings`))!.status()).toBe(404);
});

test('a hidden group answers like a made-up one, and is named nowhere', async ({ context }) => {
  const daniel = await fetchAs(context, 'daniel-ong', HIDDEN, 'html');
  expect(daniel.response.status()).toBe(200);
  expect(daniel.body).toContain('People cases');

  for (const kind of ['html', 'data'] as const) {
    for (const under of ['', '/processes', '/settings', '/settings?remove=1']) {
      const hidden = await fetchAs(context, 'mei-lin', HIDDEN + under, kind);
      const unknown = await fetchAs(context, 'mei-lin', `/groups/people-cases-samplf${under}`, kind);
      expect(hidden.response.status()).toBe(unknown.response.status());
      if (kind === 'html') expect(hidden.response.status()).toBe(404);
      expect(hidden.body).not.toContain('People cases');
      expect(hidden.body.length).toBe(unknown.body.length);
    }
    for (const path of ['/', '/groups', '/processes', '/processes/new', '/processes/new?group=people-cases-sample', '/areas', '/p/disciplinary-cases']) {
      const { body } = await fetchAs(context, 'mei-lin', path, kind);
      expect(body, path).not.toContain('People cases');
    }
    const priya = await fetchAs(context, 'priya-nair', '/groups', kind);
    expect(priya.body).not.toMatch(/New starters|People cases/);
  }
});

test('Mei makes a group, moves Onboarding in, renames it and removes it', async ({ page, context }) => {
  await makeGroup(page, 'Joiners');
  await expect(page.getByRole('heading', { name: 'Nothing you can open here yet' })).toBeVisible();
  await checkLayout(page);

  await page.getByRole('link', { name: 'Choose processes' }).click();
  const onboarding = page.getByRole('checkbox', { name: 'Onboarding' });
  await expect(onboarding).not.toBeChecked();
  await expect(onboarding).toHaveAccessibleDescription('Now in New starters. Ticking it moves it here.');
  await checkLayout(page);
  await onboarding.check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: /Onboarding/ })).toBeVisible();

  // Raj can now see the new group, but not Mei's old one, which holds nothing he can open.
  await as(context, 'raj-kumar');
  await page.reload();
  await expect(main(page).getByRole('list', { name: 'Groups' })).toHaveText('JoinersAll groups');
  await as(context, 'mei-lin');
  await page.reload();

  await page.getByRole('link', { name: 'Group settings' }).click();
  await checkLayout(page);
  await page.getByRole('textbox', { name: 'What is the group called?' }).fill('new starters');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(
    page.getByText('You already have a group called New starters. Choose another name.'),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'What is the group called?' }).fill('First week');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(heading(page, 'First week')).toBeVisible();

  await page.getByRole('link', { name: 'Group settings' }).click();
  await page.getByRole('link', { name: 'Remove group' }).click();
  await expect(heading(page, 'Remove First week?')).toBeVisible();
  await checkLayout(page);
  await page.getByRole('button', { name: 'Remove group' }).click();
  await expect(page).toHaveURL('/groups');
  await expect(page.getByText('First week')).toHaveCount(0);
  await page.goto('/p/onboarding');
  await expect(heading(page, 'Onboarding')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText('Processes / Hire to retire / Onboarding');
});

test('a long group name fits everywhere', async ({ page }) => {
  await makeGroup(page, 'x'.repeat(80));
  await checkLayout(page);
  for (const path of ['/groups', '/processes/new', MINE]) {
    await page.goto(path);
    await checkLayout(page);
  }
});

test('a group removed while the form is open is explained, and nothing typed is lost', async ({ page, context }) => {
  await page.goto('/processes/new?group=new-starters-sample');
  await page.getByRole('textbox', { name: 'What is the process called?' }).fill('Welcome lunch');
  const other = await context.newPage();
  await other.goto(`${MINE}/settings?remove=1`);
  await other.getByRole('button', { name: 'Remove group' }).click();
  await expect(other).toHaveURL('/groups');

  await page.getByRole('button', { name: 'Create and add sources' }).click();
  await expect(page.getByText('Choose a group from the list.')).toBeVisible();
  const group = page.getByRole('combobox', { name: 'Which group is it in?' });
  await expect(group).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'What is the process called?' })).toHaveValue('Welcome lunch');
  await group.selectOption('No group');
  await page.getByRole('button', { name: 'Create and add sources' }).click();
  await expect(page).toHaveURL('/p/welcome-lunch/sources');
});

test('on a small screen the menu shows only All groups', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await page.goto('/');
  await expect(main(page).getByRole('link', { name: 'All groups' })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'New starters' })).toBeHidden();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('making, filling and removing a group all work', async ({ page }) => {
    await makeGroup(page, 'Joiners');
    await page.getByRole('link', { name: 'Choose processes' }).click();
    await page.getByRole('checkbox', { name: 'Onboarding' }).check();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('row', { name: /Onboarding/ })).toBeVisible();
    await page.getByRole('link', { name: 'Group settings' }).click();
    await page.getByRole('link', { name: 'Remove group' }).click();
    await page.getByRole('button', { name: 'Remove group' }).click();
    await expect(page).toHaveURL('/groups');
    await expect(page.getByText('Joiners')).toHaveCount(0);
  });
});
