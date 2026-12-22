import { render, screen } from '@testing-library/react';
import { PEOPLE } from '@/server/sample-data';
import { searchFor } from '@/server/search';
import { SearchResults } from './SearchResults';

const show = (query: string) => render(<SearchResults results={searchFor(PEOPLE[0], query)} />);

test('groups what it found, with links', () => {
  show('payroll');
  expect(screen.getByRole('heading', { name: 'Processes (1)' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Steps (2)' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'People (1)' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Payroll changes/ })).toHaveAttribute('href', '/p/payroll-changes');
  expect(screen.getByRole('link', { name: /Add to payroll/ })).toHaveAttribute('href', '/p/onboarding/draft?step=add-to-payroll#step');
});

test('a restricted name looks the same as a word that matches nothing', () => {
  const { container, unmount } = show('grace');
  expect(container).toHaveTextContent('Nothing matches “grace”. Search covers only processes you can see.');
  const restricted = container.innerHTML.replace('grace', 'WORD');
  unmount();
  expect(show('zzzzz').container.innerHTML.replace('zzzzz', 'WORD')).toBe(restricted);
});

test('asks for more than one letter', () => {
  show('a');
  expect(screen.getByText('Type at least 2 letters.')).toBeInTheDocument();
});

test('shows markup as plain text', () => {
  const { container } = show('<b>hi</b>');
  expect(container).toHaveTextContent('Nothing matches “<b>hi</b>”.');
});
