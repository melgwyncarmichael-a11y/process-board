import AxeBuilder from '@axe-core/playwright';
import { type Page, expect } from '@playwright/test';

/**
 * Fits every width and passes axe. `title` is this page's own tab title: after a click, Next.js shows
 * the page a moment before it changes the title, and checking in between finds a page without one.
 */
export async function checkLayout(page: Page, title: string) {
  await expect(page).toHaveTitle(`${title} · Process board`);
  for (const width of [400, 700, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `sideways scroll at ${width}px`).toBeLessThanOrEqual(0);
    // The title is checked above, which waits. A page that refreshes itself has none for an instant.
    const { violations } = await new AxeBuilder({ page }).disableRules('document-title').analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  }
}
