import { render, screen, within } from '@testing-library/react';
import { libraryHref } from '@/lib/library';
import { libraryFor } from '@/server/library';
import { PEOPLE } from '@/server/sample-data';
import { FilterBar } from './FilterBar';
import { LibraryTable } from './LibraryTable';

const library = (raw = {}) => libraryFor(PEOPLE[0], raw);
const cells = (name: RegExp) =>
  within(screen.getByRole('row', { name }))
    .getAllByRole('cell')
    .map((c) => c.textContent);

test('chips show counts, mark the chosen one and keep the other filters', () => {
  render(<FilterBar library={library({ show: 'yours', area: 'Hire to retire', q: 'r' })} />);
  const chips = within(screen.getByRole('navigation', { name: 'Filter processes' })).getAllByRole('link');
  expect(chips.map((c) => c.textContent)).toEqual([
    'All you can see (3)',
    'Yours (3)',
    'Needs your review (1)',
    'Approved (0)',
    'Restricted (1)',
  ]);
  expect(chips.filter((c) => c.getAttribute('aria-current') === 'true')).toEqual([chips[1]]);
  expect(chips[3]).toHaveAttribute('href', '/processes?show=approved&area=Hire+to+retire&q=r');
  expect(chips[0]).toHaveAttribute('href', '/processes?area=Hire+to+retire&q=r');
});

test('the search form keeps the chosen chip', () => {
  const { container } = render(<FilterBar library={library({ show: 'yours', area: 'Hire to retire', q: 'pay' })} />);
  expect(Object.fromEntries(new FormData(container.querySelector('form')!))).toEqual({
    show: 'yours',
    area: 'Hire to retire',
    q: 'pay',
  });
  const options = within(screen.getByRole('combobox', { name: 'Process area' })).getAllByRole('option');
  expect(options.map((o) => o.textContent)).toEqual([
    'All process areas',
    'Hire to retire',
    'Procure to pay',
    'Record to report',
  ]);
});

test('a full row links to its process and fills every column', () => {
  render(<LibraryTable library={library()} />);
  expect(cells(/Onboarding.*Hire to retire/)).toEqual([
    'Hire to retire',
    'Verify · v1',
    'Team: HR, IT, Payroll, Managers',
    'Owner',
    'Mei Lin',
    'Today',
  ]);
  expect(screen.getByRole('link', { name: 'Onboarding' })).toHaveAttribute('href', '/p/onboarding');
});

test('a name-only row says so, and offers to request access', () => {
  render(<LibraryTable library={library()} />);
  expect(cells(/Disciplinary cases/)).toEqual(['Hidden', 'Hidden', 'Restricted', 'Request access', 'Hidden', 'Hidden']);
  expect(screen.getByText('Name visible, content hidden')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Request access to Disciplinary cases' })).toHaveAttribute(
    'href',
    '/p/disciplinary-cases',
  );
  expect(screen.queryByRole('link', { name: 'Disciplinary cases' })).not.toBeInTheDocument();
});

test('with no matches, offers to clear the filters', () => {
  render(<LibraryTable library={library({ q: 'zzzz' })} />);
  expect(screen.getByText('No processes match.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute('href', '/processes');
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

test('addresses leave out empty filters and escape odd text', () => {
  expect(libraryHref({ show: 'all', query: '' }, {})).toBe('/processes');
  expect(libraryHref({ show: 'all', query: 'a&show=yours' }, {})).toBe('/processes?q=a%26show%3Dyours');
});
