import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { fetchAs } from './fetch-as';

const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);

const nameBox = (page: Page) => page.getByRole('textbox', { name: 'What is the process called?' });
const area = (page: Page) => page.getByRole('combobox', { name: 'Which process area is it in?' });
const approver = (page: Page) => page.getByRole('combobox', { name: 'Who approves the finished map?' });
const submit = (page: Page) => page.getByRole('button', { name: 'Create and add sources' });

async function fill(page: Page, name: string) {
  await nameBox(page).fill(name);
  await area(page).selectOption('Hire to retire');
}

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

test('Raj starts a process, and everyone sees only what they should', async ({ page, context, browser }) => {
  await as(context, 'raj-kumar');
  await page.goto('/');
  await page.getByRole('link', { name: 'Map a new process' }).click();
  await fill(page, 'Laptop repairs');
  await approver(page).selectOption('Daniel Ong, Head of HR');
  await submit(page).click();

  await expect(page).toHaveURL('/p/laptop-repairs/sources');
  await expect(page.getByRole('heading', { level: 1, name: 'What happens today?' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Process steps' })).toContainText('Approver: Daniel Ong');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Processes' }).click();
  await expect(page.getByRole('row', { name: /Laptop repairs/ })).toHaveText(
    /Laptop repairs.*Hire to retire.*Sources.*Team: IT.*Owner.*Raj Kumar.*Today/,
  );
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Your processes' })).toContainText('Laptop repairs');
  await page.goto('/areas');
  await expect(page.getByRole('list', { name: 'Process areas' })).toContainText('You can open 2 of 5 processes');

  // Priya, in the same browser, gets the name and nothing else.
  for (const kind of ['html', 'data'] as const) {
    const { body } = await fetchAs(context, 'priya-nair', '/p/laptop-repairs', kind);
    expect(body).toContain('Laptop repairs');
    expect(body).not.toContain('Hire to retire');
  }
  await page.goto('/processes');
  await expect(page.getByRole('row', { name: /Laptop repairs/ })).toContainText('Name visible, content hidden');

  // Another browser has its own sample data.
  const other = await browser.newContext({ baseURL: 'http://localhost:3100' });
  const otherPage = await other.newPage();
  await otherPage.goto('/processes');
  await expect(otherPage.getByText('Laptop repairs')).toHaveCount(0);
  expect((await otherPage.goto('/p/laptop-repairs'))!.status()).toBe(404);
  await other.close();
});

test('the empty form explains itself, keeps what was typed and goes to the first problem', async ({ page }) => {
  await page.goto('/processes/new');
  await page.getByRole('checkbox', { name: 'HR' }).uncheck();
  await approver(page).selectOption('Daniel Ong, Head of HR');
  await submit(page).click();
  for (const text of [
    'Enter a name, such as "Leaver checklist".',
    'Choose a process area.',
    'Choose at least one team.',
  ]) {
    await expect(page.getByText(text)).toBeVisible();
  }
  await expect(nameBox(page)).toBeFocused();
  await expect(approver(page)).toHaveValue('daniel-ong');
  await expect(page.getByRole('checkbox', { name: 'HR' })).not.toBeChecked();
  await checkLayout(page);

  await fill(page, ' onboarding ');
  await page.getByRole('radio', { name: /Restricted/ }).check();
  await submit(page).click();
  await expect(page.getByText('There is already a process called Onboarding. Choose another name.')).toBeVisible();
  await expect(page.getByText('Choose a process area.')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: /Restricted/ })).toBeChecked();
  await expect(area(page)).toHaveValue('Hire to retire');
});

test('teams show only while Team is chosen, and are dropped otherwise', async ({ page }) => {
  await page.goto('/processes/new');
  await expect(page.getByRole('checkbox', { name: 'HR' })).toBeVisible();
  await page.getByRole('radio', { name: /Open/ }).check();
  await expect(page.getByRole('checkbox', { name: 'HR' })).toBeHidden();
  await fill(page, 'Meeting rooms');
  await submit(page).click();
  await expect(page).toHaveURL('/p/meeting-rooms/sources');
  await page.goto('/processes');
  await expect(page.getByRole('row', { name: /Meeting rooms/ })).toContainText('Open to all staff');
});

test('a double click makes one process', async ({ page }) => {
  await page.goto('/processes/new');
  await fill(page, 'Laptop repairs');
  await submit(page).dblclick();
  await expect(page).toHaveURL('/p/laptop-repairs/sources');
  await page.goto('/processes');
  await expect(page.getByRole('row', { name: /Laptop repairs/ })).toHaveCount(1);
});

test('odd names are kept as typed and stay plain text', async ({ page }) => {
  for (const [name, id] of [
    ['🎉', 'process'],
    ['<b>hi</b>', 'b-hi-b'],
    ['x'.repeat(80), 'x'.repeat(80)],
  ]) {
    await page.goto('/processes/new');
    await fill(page, name);
    await submit(page).click();
    await expect(page).toHaveURL(`/p/${id}/sources`);
    await page.goto(`/p/${id}`);
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    await checkLayout(page);
  }
  for (const path of ['/', '/processes', '/areas']) {
    await page.goto(path);
    await checkLayout(page);
  }
});

test('a tampered form is checked again on the server', async ({ page }) => {
  await page.goto('/processes/new');
  await fill(page, 'Sneaky');
  // Add the owner to the approver list, and claim to be someone else.
  await page.evaluate(() => {
    document.querySelector('#approver')!.append(new Option('Me', 'mei-lin'));
    const input = Object.assign(document.createElement('input'), { type: 'hidden', name: 'owner', value: 'daniel-ong' });
    document.querySelector('main form')!.append(input);
  });
  await approver(page).selectOption('Me');
  await submit(page).click();
  await expect(page.getByText("You can't approve your own process. Choose someone else.")).toBeVisible();

  await approver(page).selectOption('Choose later');
  await submit(page).click();
  await expect(page).toHaveURL('/p/sneaky/sources');
  await page.goto('/processes');
  await expect(page.getByRole('row', { name: /Sneaky/ })).toContainText('Mei Lin');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('errors and creating both work', async ({ page }) => {
    await page.goto('/processes/new');
    await nameBox(page).fill('Laptop repairs');
    await page.getByRole('radio', { name: /Restricted/ }).check();
    await submit(page).click();
    await expect(page.getByText('Choose a process area.')).toBeVisible();
    await expect(nameBox(page)).toHaveValue('Laptop repairs');
    await expect(page.getByRole('radio', { name: /Restricted/ })).toBeChecked();
    await area(page).selectOption('Procure to pay');
    await submit(page).click();
    await expect(page).toHaveURL('/p/laptop-repairs/sources');
  });
});
