import { render, screen } from '@testing-library/react';
import { Sidebar } from './Sidebar';

let pathname = '';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

const NAMES = ['Audits', 'Benefits', 'Contracts', 'Expenses', 'Leavers', 'New starters'];
const groups = NAMES.map((name, i) => ({ id: `g${i}`, name }));
const show = (at: string, shown = groups) => {
  pathname = at;
  render(<Sidebar company="Harbourline Services" viewer={{ name: 'Raj Kumar', job: 'IT' }} groups={shown} />);
};
const current = () =>
  screen.getAllByRole('link').flatMap((a) => (a.getAttribute('aria-current') === 'page' ? [a.textContent] : []));

test.each([
  ['/p/onboarding/draft', 'Processes'],
  ['/groups', 'All groups'],
  ['/groups/new', 'All groups'],
  ['/groups/g0', 'Audits'],
  ['/groups/g0/settings', 'Audits'],
  ['/groups/g5', 'All groups'],
])('%s marks only %s', (at, expected) => {
  show(at);
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  expect(current()).toEqual([expected]);
});

test('shows five groups, then all of them', () => {
  show('/');
  expect(screen.getByRole('list', { name: 'Groups' })).toHaveTextContent('AuditsBenefitsContractsExpensesLeaversAll groups');
});

test('with no groups, still leads to the page about them', () => {
  show('/', []);
  expect(screen.getByRole('list', { name: 'Groups' })).toHaveTextContent('All groups');
});

test('shows the company and who is signed in', () => {
  show('/');
  expect(screen.getByText('Harbourline Services')).toBeInTheDocument();
  expect(screen.getByText('Signed in: Raj Kumar, IT')).toBeInTheDocument();
});
