import { type BrowserContext, expect } from '@playwright/test';

const NAMES = {
  'raj-kumar': 'Raj Kumar',
  'ben-carter': 'Ben Carter',
  'mei-lin': 'Mei Lin',
  'priya-nair': 'Priya Nair',
  'daniel-ong': 'Daniel Ong',
  'arjun-rao': 'Arjun Rao',
  'farah-aziz': 'Farah Aziz',
  'siti-rahman': 'Siti Rahman',
};
export type PersonId = keyof typeof NAMES;

/** Only people in the role switcher: anyone else would quietly become Mei. */
export const as = (context: BrowserContext, id: PersonId) =>
  context.addCookies([{ name: 'demo_person', value: id, url: 'http://localhost:3100' }]);

/**
 * What the server sends this person, as raw text: the page itself ('html'), or the data
 * Next.js fetches when you click a link ('data').
 *
 * The cookie goes in the browser's cookie jar, because a hand-set Cookie header is dropped when
 * Next.js redirects data requests. So the reply is also checked to be for the right person.
 */
export async function fetchAs(context: BrowserContext, id: PersonId, path: string, kind: 'html' | 'data') {
  await as(context, id);
  const response = await context.request.get(path, { headers: kind === 'data' ? { RSC: '1' } : {} });
  const body = await response.text();
  expect(response.headers()['content-type']).toContain(kind === 'data' ? 'text/x-component' : 'text/html');
  expect(body).toMatch(new RegExp(`viewer\\\\?":\\{\\\\?"name\\\\?":\\\\?"${NAMES[id]}`));
  return { response, body };
}

/**
 * The development-only role switcher names people on every page. This takes out its options:
 * <option ...>Daniel Ong, approver</option> in HTML, ["Daniel Ong",", ","approver"] in page data.
 */
export const withoutSwitcher = (body: string) =>
  body.replace(/<option.*?<\/option>/g, '').replace(/\[\\?"[\w ]+\\?",\\?", \\?",\\?"[\w ]+\\?"\]/g, '');
