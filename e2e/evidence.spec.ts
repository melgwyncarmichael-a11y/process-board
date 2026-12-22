import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { checkLayout } from './check-layout';
import { fetchAs } from './fetch-as';

const as = (context: BrowserContext, id: string) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);
const DRAFT = '/p/onboarding/draft';
const SOURCES = '/p/onboarding/sources';
const box = (page: Page, name: string) => page.getByRole('region', { name });
const cards = (page: Page, tag: string) =>
  page.getByRole('region', { name: 'Map' }).getByRole('link', { name: new RegExp(`${tag}$`) });
const WORDS = /Which role\?|Laptop pls|TechSupply says|Accounts done/;

/** Raj answers for his own words in the chat. */
async function rajSays(page: Page, context: BrowserContext, answer: string) {
  await as(context, 'raj-kumar');
  await page.goto(`${SOURCES}?answer=s1`);
  await page
    .getByRole('region', { name: 'Can HR–IT onboarding chat be used to map Onboarding?' })
    .getByRole('button', { name: answer })
    .click();
  await expect(page).toHaveURL(new RegExp(`${SOURCES}$`));
  await as(context, 'mei-lin');
}

test('by keyboard: read the words behind a step, then see the source', async ({ page }) => {
  await page.goto(DRAFT);
  await page.getByRole('link', { name: /^Chase role/ }).press('Enter');
  const step = box(page, 'Chase role and approval');
  await expect(step).toContainText("“can't create accounts without manager approval”");
  await step.getByRole('link', { name: 'HR–IT onboarding chat' }).first().press('Enter');
  await expect(box(page, 'Before the AI reads anything')).toContainText('HR–IT onboarding chat');
});

test('a step found by searching opens on the map', async ({ page }) => {
  await page.goto('/?q=deliver+laptop');
  await page.getByRole('link', { name: /^Deliver laptop/ }).click();
  await expect(box(page, 'Deliver laptop')).toContainText('TechSupply says three working days');
});

test('when consent is taken back the words go at once, and return with it', async ({ page, context }) => {
  await rajSays(page, context, "No, don't use it");
  await page.goto(`${DRAFT}?step=chase-role`);
  await expect(cards(page, 'no evidence')).toHaveCount(4);
  await expect(box(page, 'Chase role and approval')).toContainText("The words aren't shown");
  await checkLayout(page, 'Draft · Onboarding');
  await page.goto(`${DRAFT}?view=list&step=chase-role`);
  await checkLayout(page, 'Draft · Onboarding');
  for (const kind of ['html', 'data'] as const) {
    for (const id of ['mei-lin', 'raj-kumar'] as const) {
      const { body } = await fetchAs(context, id, `${DRAFT}?step=chase-role`, kind);
      expect(body).toContain('No evidence');
      expect(body).not.toMatch(WORDS);
    }
  }
  // The preview on Sources goes with them.
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', `${SOURCES}?preview=s1`, kind)).body).not.toMatch(WORDS);
  }
  await rajSays(page, context, 'Yes, use it');
  await page.goto(`${DRAFT}?step=chase-role`);
  await expect(cards(page, 'no evidence')).toHaveCount(0);
  await expect(box(page, 'Chase role and approval')).toContainText('Which role?');
});

test('removing a source warns first, and then its name is gone from the map', async ({ page, context }) => {
  await page.goto(`${SOURCES}/s4/remove`);
  await expect(page.getByText("2 steps in draft 3 use its words. They'll lose that evidence.")).toBeVisible();
  await page.getByRole('button', { name: 'Remove it' }).click();
  // Leaving before the answer comes back would cancel the removal.
  await expect(page).toHaveURL(new RegExp(`${SOURCES}$`));
  await page.goto(`${DRAFT}?step=plan-first-week`);
  await expect(box(page, 'Plan first week')).toContainText('The source this came from was removed.');
  await expect(cards(page, 'low confidence')).toHaveText(/^Email HR: offer signed/);
  for (const path of [`${DRAFT}?step=plan-first-week`, `${DRAFT}?step=offer-signed`, `${DRAFT}?view=list`]) {
    expect((await fetchAs(context, 'mei-lin', path, 'data')).body).not.toMatch(/voice note|first week myself/);
  }
});

test('quotes, sources and tags never reach a viewer, or someone without access', async ({ context }) => {
  const secret = /Which role\?|HR–IT onboarding chat|Low confidence|first week myself/;
  for (const kind of ['html', 'data'] as const) {
    expect((await fetchAs(context, 'mei-lin', `${DRAFT}?step=chase-role`, kind)).body).toMatch(secret);
    for (const id of ['ben-carter', 'priya-nair'] as const) {
      expect((await fetchAs(context, id, `${DRAFT}?step=chase-role`, kind)).body, id).not.toMatch(secret);
    }
  }
});

test('low confidence fits beside a question mark, on every width', async ({ page }) => {
  await page.goto('/p/recruitment/draft?step=make-offer');
  await expect(box(page, 'Make the offer')).toContainText('It rests on one line in a guide.');
  const card = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: /^Make the offer/ }) }).first();
  const tag = (await card.getByText('Low confidence', { exact: true }).boundingBox())!;
  const mark = (await card.getByText('?', { exact: true }).boundingBox())!;
  expect(tag.x + tag.width).toBeLessThanOrEqual(mark.x);
  await checkLayout(page, 'Draft · Recruitment');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the words, the link and the warning all work', async ({ page }) => {
    await page.goto(DRAFT);
    await page.getByRole('link', { name: /^Plan first week/ }).click();
    await box(page, 'Plan first week').getByRole('link', { name: 'Sales manager voice note' }).click();
    await page.getByRole('link', { name: 'Remove Sales manager voice note' }).click();
    await page.getByRole('button', { name: 'Remove it' }).click();
    await page.goto(DRAFT);
    await expect(cards(page, 'no evidence')).toHaveCount(1);
  });
});
