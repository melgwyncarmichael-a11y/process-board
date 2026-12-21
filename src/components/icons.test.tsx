import { render, screen } from '@testing-library/react';
import { areasFor } from '@/server/areas';
import { homeFor } from '@/server/home';
import { libraryFor } from '@/server/library';
import { PEOPLE } from '@/server/sample-data';
import { AreasView } from './areas/AreasView';
import { HomeLists } from './home/HomeLists';
import { LibraryTable } from './library/LibraryTable';
import { Sidebar } from './shell/Sidebar';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const icon = (el: Element) => el.querySelector('svg')?.getAttribute('class')?.match(/lucide-([a-z-]+)/)?.[1];
const mei = PEOPLE[0];

test('each menu item has its own icon, and its name is still just the word', () => {
  render(<Sidebar company="Harbourline Services" viewer={mei} groups={[]} />);
  expect(screen.getAllByRole('link').map((a) => [a.textContent, icon(a)])).toEqual([
    ['Home', 'house'],
    ['Processes', 'list'],
    ['All groups', undefined], // belongs to Processes, so it needs no icon of its own
    ['Process areas', 'layers'],
    ['Sources library', 'inbox'],
    ['Settings and access', 'shield'],
  ]);
  expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
});

test('each kind of task has its own icon', () => {
  const seen = new Map<string, string | undefined>();
  for (const id of ['mei-lin', 'siti-rahman']) {
    const { container, unmount } = render(<HomeLists home={homeFor(PEOPLE.find((p) => p.id === id)!)} />);
    for (const row of container.querySelectorAll('tbody tr')) {
      const tag = row.querySelector('td')!;
      seen.set(tag.textContent!, icon(tag));
    }
    unmount();
  }
  expect(Object.fromEntries(seen)).toEqual({
    'Access request': 'key',
    Answer: 'message-square',
    Consent: 'pen',
    Verify: 'circle-check',
  });
});

test('in the library, Restricted has a lock and Request access a key', () => {
  render(<LibraryTable library={libraryFor(mei, { q: 'cases' })} />);
  const row = screen.getByRole('row', { name: /Disciplinary cases/ });
  expect([...row.querySelectorAll('svg')].map((s) => icon(s.parentElement!))).toEqual(['lock', 'key']);
});

test('every icon is hidden from screen readers and sits beside a word', () => {
  const { container } = render(
    <>
      <Sidebar company="Harbourline Services" viewer={mei} groups={[]} />
      <HomeLists home={homeFor(mei)} />
      <LibraryTable library={libraryFor(mei, {})} />
      <AreasView data={areasFor(mei)} />
    </>,
  );
  const icons = [...container.querySelectorAll('svg')];
  expect(icons.length).toBeGreaterThan(10);
  for (const svg of icons) {
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg.parentElement!.textContent!.trim()).not.toBe('');
  }
});
