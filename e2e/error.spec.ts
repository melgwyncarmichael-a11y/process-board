import { type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { as } from './fetch-as';

/** The server can't be reached when something is sent. */
const cutOff = (page: Page) =>
  page.route('**/p/**', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));

test('when a page breaks: a plain message, the menu still there, and a way back', async ({ page, context }) => {
  await as(context, 'arjun-rao');
  await page.goto('/p/recruitment/draft/back');
  const title = (await page.title()).replace(' · Process board', '');
  await cutOff(page);
  await page.getByRole('button', { name: 'Go back to draft 1' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await checkLayout(page, title);

  await page.unroute('**/p/**');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Go back to draft 1' })).toBeVisible();
});

test('when the connection drops while saving: the numbers stay, and trying again saves them', async ({ page, context }) => {
  await as(context, 'mei-lin');
  await page.goto('/p/onboarding/savings');
  const minutes = page.getByRole('textbox', { name: 'Minutes each time, what if', exact: true });
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await cutOff(page);
  await minutes.fill('9');
  await save.click();
  const message = page.getByText(/This may not have been sent\. Your changes are still here\./);
  await expect(message).toBeVisible();
  await expect(minutes).toHaveValue('9');
  await checkLayout(page, 'Savings · Onboarding');

  await page.unroute('**/p/**');
  await save.click();
  await expect(page.getByText('Saved for everyone working on this process.')).toBeVisible();
  await expect(message).toHaveCount(0);
  await page.reload();
  await expect(minutes).toHaveValue('9');
});
