import { render, screen, within } from '@testing-library/react';
import { areasFor } from '@/server/areas';
import { PEOPLE } from '@/server/sample-data';
import { AreasView } from './AreasView';

const show = (id: string, records?: []) => render(<AreasView data={areasFor(PEOPLE.find((p) => p.id === id)!, records)} />);

test('a card links to its area in the library only when there is something to open', () => {
  show('mei-lin');
  const cards = within(screen.getByRole('list', { name: 'Process areas' }));
  const card = cards.getByRole('link', { name: /Hire to retire/ });
  expect(card).toHaveAttribute('href', '/processes?area=Hire+to+retire');
  expect(card).toHaveTextContent('You can open 3 of 5 processes');
  const items = cards.getAllByRole('listitem');
  expect(items).toHaveLength(4);
  expect(items[1]).toHaveTextContent('Order to cash');
  expect(items[1]).toHaveTextContent('Nothing you can open yet');
  expect(within(items[1]).queryByRole('link')).not.toBeInTheDocument();
});

test('the table shows each process, with a dash when there is no draft', () => {
  show('mei-lin');
  const table = within(screen.getByRole('table', { name: 'Processes' }));
  expect(table.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
    'Process',
    'Process area',
    'Stage',
    'Sources',
    'Open questions',
    'Owner',
  ]);
  const cells = within(table.getByRole('row', { name: /Payroll changes/ })).getAllByRole('cell');
  expect(cells.map((c) => c.textContent)).toEqual(['Hire to retire', 'Sources', '3', '–No draft yet', 'Mei Lin']);
  expect(within(cells[3]).getByText('–')).toHaveAttribute('aria-hidden', 'true');
  expect(table.getByRole('link', { name: 'Recruitment' })).toHaveAttribute('href', '/p/recruitment');
  expect(screen.getByRole('link', { name: 'Map a new process' })).toHaveAttribute('href', '/processes/new');
  expect(screen.getByRole('link', { name: 'All processes' })).toHaveAttribute('href', '/processes');
});

test('"Needs you" links each task to its page', () => {
  show('mei-lin');
  const links = within(screen.getByRole('list', { name: 'Needs you' })).getAllByRole('link');
  expect(links.map((a) => a.getAttribute('href'))).toEqual([
    '/p/payroll-changes/access',
    '/p/recruitment/draft#q-q1',
    '/p/recruitment/sources',
  ]);
  expect(links[1]).toHaveTextContent('2 questions from the AI, 1 push-back');
  expect(links[1]).toHaveTextContent('Recruitment, draft 2 · Tomorrow');
});

test('with nothing to do, says so', () => {
  show('ben-carter');
  expect(screen.getByText('Nothing needs you right now.')).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'Needs you' })).not.toBeInTheDocument();
});

test('with nothing to open, explains the five steps instead', () => {
  show('mei-lin', []);
  expect(screen.getByText('There are no processes you can open yet.')).toBeInTheDocument();
  const steps = within(screen.getByRole('list', { name: 'How a process is mapped' })).getAllByRole('listitem');
  expect(steps.map((s) => s.querySelector('b')!.textContent)).toEqual([
    '1 Sources',
    '2 Draft',
    '3 Verify',
    '4 Approve',
    '5 Automate',
  ]);
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Map your first process' })).toHaveAttribute('href', '/processes/new');
});
