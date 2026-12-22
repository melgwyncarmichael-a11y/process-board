import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { fetchAs } from './fetch-as';

const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);
const SOURCES = '/p/onboarding/sources';
const panel = (page: Page) => page.getByRole('region', { name: 'Before the AI reads anything' });
const chat = (page: Page) => page.getByRole('row', { name: /HR–IT onboarding chat/ });
const ask = (page: Page) => page.getByRole('region', { name: 'Can HR–IT onboarding chat be used to map Onboarding?' });
const REASON = 'We need to see who gets called';

/** By keyboard, as the person signed in now. */
async function turnOffPhones(page: Page, reason = REASON) {
  await page.goto(`${SOURCES}?preview=s1`);
  await panel(page).getByRole('link', { name: 'Turn off… phone numbers and email addresses' }).press('Enter');
  await page.getByRole('textbox', { name: 'Why does the AI need them?' }).fill(reason);
  await page.getByRole('button', { name: 'Let the AI see them' }).press('Enter');
  await expect(chat(page)).toContainText('3 phone numbers visible to the AI');
}

test('Raj is asked again before the AI sees phone numbers', async ({ page, context }) => {
  await page.goto(SOURCES);
  await expect(panel(page)).toContainText('NAME, hidden');
  await checkLayout(page, 'Sources · Onboarding');
  await panel(page).getByRole('link', { name: /Turn off… phone/ }).click();
  await checkLayout(page, 'What the AI can see · Onboarding');
  await page.getByRole('button', { name: 'Let the AI see them' }).click();
  await expect(page.getByText(/^Say why, such as/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Why does the AI need them?' })).toBeFocused();

  await turnOffPhones(page);
  await expect(chat(page)).toContainText('Waiting for Raj Kumar');
  await expect(chat(page)).toContainText('On hold');
  await expect(panel(page)).toContainText("The words aren't shown until everyone has agreed.");
  await checkLayout(page, 'Sources · Onboarding');

  await as(context, 'raj-kumar');
  await page.goto('/');
  await page.getByRole('row', { name: /Allow HR–IT onboarding chat/ }).getByRole('link', { name: /Give consent/ }).click();
  await expect(ask(page)).toContainText(REASON);
  await checkLayout(page, 'Sources · Onboarding');
  await ask(page).getByRole('button', { name: 'Yes, use it' }).click();
  await expect(chat(page)).toContainText('Read');
  await expect(ask(page)).toHaveCount(0);

  await as(context, 'mei-lin');
  await page.goto(SOURCES);
  await expect(panel(page)).toContainText('PHONE, visible to the AI');
  await panel(page).getByRole('button', { name: /Hide again/ }).click();
  await expect(chat(page)).toContainText('1 name and 3 phone numbers hidden');
});

test("a yes from a page that was already open doesn't cover more", async ({ page, context }) => {
  await turnOffPhones(page);
  await page.getByRole('button', { name: /Hide again/ }).click();
  await expect(chat(page)).toContainText('3 phone numbers hidden');
  await as(context, 'raj-kumar');
  await page.goto(`${SOURCES}?answer=s1`);
  await expect(ask(page)).toContainText('You said yes.');

  const mei = await context.newPage();
  await as(context, 'mei-lin');
  await turnOffPhones(mei);
  await as(context, 'raj-kumar');
  await ask(page).getByRole('button', { name: 'Yes, use it' }).click();
  await expect(page.getByText(/changed while your page was open/)).toBeVisible();
  await expect(ask(page)).toContainText(REASON);
  await expect(chat(page)).toContainText('On hold');
});

test('the owner is told when a contributor does it; a viewer is not', async ({ page, context }) => {
  await as(context, 'farah-aziz');
  await page.goto(SOURCES);
  await page.locator('input[type="file"]').setInputFiles({ name: 'Notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await page.getByRole('radio', { name: 'Only mine' }).check();
  await page.getByRole('button', { name: 'Add 1 source' }).click();
  const row = page.getByRole('row', { name: /Notes\.txt/ });
  await expect(row).toContainText('Not checked yet');
  await row.getByRole('link', { name: 'See what stays hidden in Notes.txt' }).click();
  await expect(panel(page)).toContainText("doesn't open files you add");
  await panel(page).getByRole('link', { name: /Turn off… names/ }).click();
  await page.getByRole('textbox', { name: 'Why does the AI need them?' }).fill('To match the rota');
  await page.getByRole('button', { name: 'Let the AI see them' }).click();
  await expect(panel(page)).toContainText('Turned off by Farah Aziz: “To match the rota”');

  await as(context, 'mei-lin');
  await page.goto('/');
  const activity = page.getByRole('list', { name: 'Recent activity' });
  await expect(activity.getByRole('listitem').first()).toContainText(
    'Farah Aziz let the AI see names of new joiners and outside people in “Notes.txt”: “To match the rota”',
  );
  await as(context, 'ben-carter');
  await page.goto('/');
  await expect(activity).toBeVisible();
  await expect(activity).not.toContainText('Notes.txt');
});

test('previews, reasons and findings go only to people who may see them', async ({ page, context }) => {
  await turnOffPhones(page);
  const secret = /new joiner|Still no form|who gets called|3 phone numbers|Before the AI reads/;
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', SOURCES, kind)).body).toMatch(secret);
    for (const id of ['ben-carter', 'priya-nair'] as const) {
      for (const path of [SOURCES, `${SOURCES}?preview=s1`, `${SOURCES}/s1/show?what=pay`, '/']) {
        expect((await fetchAs(context, id, path, kind)).body, `${id} ${path}`).not.toMatch(secret);
      }
    }
  }
  // Raj may look but not change it, which answers like a source that isn't there.
  for (const path of ['s1/show?what=pay', 's9/show?what=pay']) {
    expect((await fetchAs(context, 'raj-kumar', `${SOURCES}/${path}`, 'html')).response.status()).toBe(404);
  }
  expect((await fetchAs(context, 'mei-lin', `${SOURCES}/s1/show?what=everything`, 'html')).response.status()).toBe(404);
});

test('on a laptop the whole table shows, with something turned off', async ({ page }) => {
  await turnOffPhones(page);
  const table = page.getByRole('region', { name: 'Sources table' });
  expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('turning one off, being asked again and hiding it all work', async ({ page, context }) => {
    await turnOffPhones(page);
    await as(context, 'raj-kumar');
    await page.goto(SOURCES);
    await ask(page).getByRole('button', { name: 'Yes, use it' }).click();
    await expect(chat(page)).toContainText('Read');
    await as(context, 'mei-lin');
    await page.goto(SOURCES);
    await panel(page).getByRole('button', { name: /Hide again/ }).click();
    await expect(panel(page)).not.toContainText('visible to the AI');
  });
});
