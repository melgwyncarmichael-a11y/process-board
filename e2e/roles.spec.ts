import { type Page, expect, test } from '@playwright/test';
import { PLAIN_PORT } from '../playwright.config';

const SUB_PAGES = ['', '/access', '/sources', '/draft', '/verify', '/v/1/automate'];
// Real values from the restricted sample process.
const SECRETS = ['Grace Lim', 'Hire to retire', 'Owner: Daniel Ong', 'Process steps'];

async function viewAs(page: Page, label: string) {
  await page.getByLabel('View as (development only)').selectOption({ label });
  await page.getByRole('button', { name: 'Switch' }).click();
  await expect(page.getByText(`Signed in: ${label.split(',')[0]}`)).toBeVisible();
}

test('each person sees Onboarding in their own role', async ({ page }) => {
  await page.goto('/p/onboarding');
  for (const [label, role] of [
    ['Raj Kumar, verifier', 'Verifier'],
    ['Siti Rahman, verifier', 'Verifier'],
    ['Daniel Ong, approver', 'Approver'],
    ['Farah Aziz, contributor', 'Contributor'],
    ['Ben Carter, viewer', 'Viewer'],
    ['Mei Lin, owner', 'Owner'],
  ]) {
    await viewAs(page, label);
    await expect(page).toHaveURL('/p/onboarding');
    await expect(page.getByText(`Your role: ${role}`)).toBeVisible();
  }
  await viewAs(page, 'Priya Nair, no access');
  await expect(page.getByText("You don't have access to this process.")).toBeVisible();
  await expect(page.getByRole('list', { name: 'Process steps' })).toHaveCount(0);
});

test('choosing a person changes nothing until Switch is pressed', async ({ page }) => {
  await page.goto('/p/onboarding');
  await page.getByLabel('View as (development only)').selectOption({ label: 'Raj Kumar, verifier' });
  await expect(page.getByText('Your role: Owner')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Signed in: Mei Lin, HR operations')).toBeVisible();
});

test("going back never shows the last person's page", async ({ page }) => {
  await page.goto('/');
  await viewAs(page, 'Daniel Ong, approver');
  await page.goto('/p/disciplinary-cases');
  await expect(page.getByText('Approved by Grace Lim')).toBeVisible();
  // Move inside the app, so both pages are held in the browser's memory.
  await page.getByRole('link', { name: /1 Sources/ }).click();
  await expect(page.getByRole('heading', { name: 'What happens today?' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click();
  await expect(page.getByRole('heading', { name: 'Good morning, Daniel' })).toBeVisible();
  await viewAs(page, 'Mei Lin, owner');

  for (const move of [() => page.goBack(), () => page.goBack(), () => page.goForward()]) {
    await move();
    await expect(page.getByRole('heading', { name: 'Disciplinary cases' })).toBeVisible();
    await expect(page.getByText("You don't have access to this process.")).toBeVisible();
    await expect(page.getByText('Grace Lim')).toHaveCount(0);
  }
});

for (const person of ['mei-lin', 'priya-nair']) {
  for (const sub of SUB_PAGES) {
    test(`${person} gets only the name from /p/disciplinary-cases${sub}`, async ({ request }) => {
      // The page itself, and the payload Next.js fetches when you click a link.
      const requests: Record<string, string>[] = [{}, { RSC: '1' }];
      for (const extra of requests) {
        const response = await request.get(`/p/disciplinary-cases${sub}`, {
          headers: { Cookie: `demo_person=${person}`, ...extra },
        });
        const body = await response.text();
        expect(body).toContain('Disciplinary cases');
        for (const secret of SECRETS) expect(body).not.toContain(secret);
        expect(response.headers()['cache-control']).toContain('no-store');
      }
    });
  }
}

test('the owner does get the restricted content, so the checks above can fail', async ({ page }) => {
  await page.goto('/');
  await viewAs(page, 'Daniel Ong, approver');
  await page.goto('/p/disciplinary-cases');
  const text = await page.locator('main').innerText();
  for (const shown of ['Grace Lim', 'Hire to retire', 'Owner: Daniel Ong']) expect(text).toContain(shown);
  await expect(page.getByRole('list', { name: 'Process steps' })).toBeVisible();
});

test('without DEMO_ROLES, a production build ignores the cookie and hides the switcher', async ({ page, context }) => {
  const url = `http://localhost:${PLAIN_PORT}`;
  await context.addCookies([{ name: 'demo_person', value: 'daniel-ong', url }]);
  await page.goto(`${url}/p/disciplinary-cases`);
  await expect(page.getByText('Signed in: Mei Lin, HR operations')).toBeVisible();
  await expect(page.getByText("You don't have access to this process.")).toBeVisible();
  await expect(page.getByText('development only')).toHaveCount(0);
});
