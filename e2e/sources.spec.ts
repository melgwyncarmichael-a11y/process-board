import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { fetchAs } from './fetch-as';

const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
const SOURCES = '/p/onboarding/sources';
const file = (name: string, text = 'x') => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
const picker = (page: Page) => page.locator('input[type="file"]');

test('Mei adds a file and asks Raj, who agrees from his Home', async ({ page, context }) => {
  await page.goto(SOURCES);
  await picker(page).setInputFiles([file('Laptops.zip'), file('Payroll Q3.xlsb')]);
  await expect(page.getByText(/Save it as \.xlsx or \.csv/)).toBeVisible();
  const laptops = page.getByRole('group', { name: 'Laptops.zip' });
  await laptops.getByRole('radio', { name: /Colleagues/ }).check();
  await laptops.getByRole('checkbox', { name: 'Raj Kumar, IT' }).check();
  await checkLayout(page, 'Sources · Onboarding');
  await page.getByRole('button', { name: 'Add 1 source' }).click();
  await expect(page.getByText('Added 1 source.')).toBeVisible();
  const row = page.getByRole('row', { name: /Laptops\.zip/ });
  await expect(row).toContainText('Waiting for Raj Kumar');
  await expect(row).toContainText('On hold');
  // The bad file is still there, and the step bar has counted the good one.
  await expect(page.getByRole('group', { name: 'Payroll Q3.xlsb' })).toBeVisible();
  await expect(page.getByText('4 read, 2 on hold')).toBeVisible();

  await as(context, 'raj-kumar');
  await page.goto('/');
  await page.getByRole('row', { name: /Allow Laptops\.zip to be used/ }).getByRole('link', { name: /Give consent/ }).click();
  const ask = page.getByRole('region', { name: 'Can Laptops.zip be used to map Onboarding?' });
  await checkLayout(page, 'Sources · Onboarding');
  await ask.getByRole('button', { name: 'Yes, use it' }).click();
  await expect(ask).toHaveCount(0);
  await expect(row).toContainText('Ready');
  await expect(page.getByText('4 read, 1 ready, 1 on hold')).toBeVisible();

  await page.getByRole('link', { name: 'Change my answer about Laptops.zip' }).click();
  await ask.getByRole('button', { name: "No, don't use it" }).click();
  await expect(row).toContainText('You said no');
  await expect(row).toContainText('Not used');
});

test("what is inside a file or pasted text never leaves the browser", async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => sent.push(`${r.url()} ${r.postDataBuffer()?.toString('utf8') ?? ''}`));
  await page.goto(SOURCES);
  await picker(page).setInputFiles(file('Secret.txt', 'MARKER-IN-FILE'));
  await page.getByRole('button', { name: 'Paste text' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Pasted chat');
  await page.getByRole('textbox', { name: 'Text' }).fill('MARKER-IN-TEXT hello there');
  await page.getByRole('button', { name: 'Check it' }).click();
  for (const name of ['Secret.txt', 'Pasted chat']) {
    await page.getByRole('group', { name }).getByRole('radio', { name: 'Only mine' }).check();
  }
  await page.getByRole('button', { name: 'Add 2 sources' }).click();
  await expect(page.getByRole('row', { name: /Pasted chat/ })).toContainText('Ready');
  // Proof that this would catch it: the names were sent.
  expect(sent.join('\n')).toContain('Secret.txt');
  expect(sent.join('\n')).not.toContain('MARKER');
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  expect(kept).not.toContain('MARKER');
});

test('dropping a file beside the box does not leave the page', async ({ page }) => {
  await page.goto(SOURCES);
  await expect(page.getByRole('button', { name: 'Choose files' })).toBeVisible();
  const stopped = await page.evaluate(() => {
    const event = new DragEvent('drop', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(stopped).toBe(true);
});

test('source and company names go only to people who may see them', async ({ context }) => {
  const names = /IT ticket export|Onboarding SOP v3|TechSupply/;
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', SOURCES, kind)).body).toMatch(names);
    const ben = await fetchAs(context, 'ben-carter', SOURCES, kind);
    expect(ben.body).toContain('Only people working on it can see what');
    expect(ben.body).not.toMatch(names);
    for (const path of ['', '/s5/remove']) {
      const priya = await fetchAs(context, 'priya-nair', SOURCES + path, kind);
      expect(priya.body).not.toMatch(names);
      expect(priya.body).not.toContain('5 sources');
      const hidden = await fetchAs(context, 'mei-lin', `/p/disciplinary-cases/sources${path}`, kind);
      expect(hidden.body).not.toMatch(/Hearing checklist|Conduct policy/);
    }
  }
  // Raj may see it but not remove it, which looks the same as a source that isn't there.
  const real = await fetchAs(context, 'raj-kumar', `${SOURCES}/s5/remove`, 'html');
  const unknown = await fetchAs(context, 'raj-kumar', `${SOURCES}/s9/remove`, 'html');
  expect([real.response.status(), unknown.response.status()]).toEqual([404, 404]);
});

test('permission from outside, a company, and removing, by keyboard', async ({ page }) => {
  await page.goto('/p/payroll-changes/sources');
  await expect(page.getByText('Transcribing, 60%')).toBeVisible();
  // On a laptop the whole table shows, without scrolling inside it.
  const table = page.getByRole('region', { name: 'Sources table' });
  expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('link', { name: 'Say how they agreed to Emails from the payroll provider' }).press('Enter');
  const note = page.getByRole('textbox', { name: 'How did they agree?' });
  await note.press('Enter');
  await expect(page.getByText('Say how they agreed, such as "By email on 2 December".')).toBeVisible();
  await expect(note).toBeFocused();
  await checkLayout(page, 'Sources · Payroll changes');
  await note.fill('By email on 2 December');
  await note.press('Enter');
  await expect(page.getByRole('row', { name: /payroll provider/ })).toContainText('Agreed, recorded by Mei Lin');

  const company = page.getByRole('textbox', { name: 'Company name' });
  await company.fill('PayRight');
  await page.getByRole('textbox', { name: 'What do they do?' }).fill('Runs the payroll system');
  await page.getByRole('textbox', { name: 'What do they do?' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Remove PayRight' })).toBeVisible();
  await expect(company).toBeFocused();
  await expect(company).toHaveValue('');

  await page.getByRole('link', { name: 'Remove Payroll calendar' }).press('Enter');
  await expect(heading(page, 'Remove Payroll calendar?')).toBeVisible();
  await checkLayout(page, 'Remove a source · Payroll changes');
  await page.getByRole('button', { name: 'Remove it' }).press('Enter');
  await expect(heading(page, 'What happens today?')).toBeVisible();
  await expect(page.getByRole('row', { name: /Payroll calendar/ })).toHaveCount(0);
});

test('a new process, and very long names, fit at every width', async ({ page }) => {
  await page.goto('/processes/new');
  await page.getByRole('textbox', { name: 'What is the process called?' }).fill('Laptop repairs');
  await page.getByRole('combobox', { name: 'Which process area is it in?' }).selectOption('Hire to retire');
  await page.getByRole('radio', { name: /Restricted/ }).check();
  await page.getByRole('button', { name: 'Create and add sources' }).click();
  await expect(page.getByText('No sources yet.')).toBeVisible();
  await expect(page.getByText('None yet')).toBeVisible();
  await checkLayout(page, 'Sources · Laptop repairs');

  await picker(page).setInputFiles(file(`${'x'.repeat(190)}.pdf`));
  await checkLayout(page, 'Sources · Laptop repairs');
  await page.getByRole('radio', { name: 'Only mine' }).check();
  await page.getByRole('button', { name: 'Add 1 source' }).click();
  await expect(page.getByRole('row', { name: /xxx\.pdf/ })).toBeVisible();
  await checkLayout(page, 'Sources · Laptop repairs');
  await page.getByRole('link', { name: /Turn off… salary/ }).click();
  await checkLayout(page, 'What the AI can see · Laptop repairs');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('answering, removing and marking a company work; adding files says why not', async ({ page, context }) => {
    await as(context, 'raj-kumar');
    await page.goto(SOURCES);
    await page.getByRole('button', { name: 'Yes, use it' }).click();
    await expect(page.getByRole('row', { name: /IT ticket export/ })).toContainText('Ready');

    await as(context, 'mei-lin');
    await page.goto(SOURCES);
    // By place, because Playwright's text search skips noscript.
    await expect(page.locator('main noscript p')).toBeVisible();
    await expect(page.locator('main noscript p')).toContainText('Adding files needs JavaScript.');
    await expect(page.getByText('Drop files here')).toBeHidden();
    await page.getByRole('textbox', { name: 'Company name' }).fill('Clean Co');
    await page.getByRole('textbox', { name: 'What do they do?' }).fill('Prepares the desk');
    await page.getByRole('button', { name: 'Add company' }).click();
    await expect(page.getByRole('button', { name: 'Remove Clean Co' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove TechSupply' }).click();
    await expect(page.getByText('TechSupply')).toHaveCount(0);
    await page.getByRole('link', { name: 'Remove IT ticket export' }).click();
    await page.getByRole('button', { name: 'Remove it' }).click();
    await expect(page.getByRole('row', { name: /IT ticket export/ })).toHaveCount(0);
  });
});
