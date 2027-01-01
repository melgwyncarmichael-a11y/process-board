import { expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { as } from './fetch-as';

test('when a page breaks: a plain message, the menu still there, and a way back', async ({ page, context }) => {
  await as(context, 'mei-lin');
  await page.goto('/p/onboarding/savings');
  // The server can't be reached while saving.
  await page.route('**/savings*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await page.getByRole('textbox', { name: 'Minutes each time, what if', exact: true }).fill('9');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await checkLayout(page, 'Savings · Onboarding');

  await page.unroute('**/savings*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Onboarding: savings' })).toBeVisible();
});
