import { render, screen, within } from '@testing-library/react';
import { homeFor } from '@/server/home';
import { PEOPLE } from '@/server/sample-data';
import { HomeLists } from './HomeLists';
import { Tiles } from './Tiles';

const home = (id: string) => homeFor(PEOPLE.find((p) => p.id === id)!);

test('tiles read as a number and its label', () => {
  render(<Tiles tiles={home('mei-lin').tiles} />);
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    '1 Blocking others',
    '3 Your processes',
    '2 Steps you verified this month',
    '1 Approved process in use',
  ]);
});

test('each task says what it is and links to its page', () => {
  render(<HomeLists home={home('mei-lin')} />);
  const rows = within(screen.getByRole('table', { name: 'Your tasks' })).getAllByRole('row').slice(1);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveTextContent('Access request');
  expect(within(rows[0]).getByRole('link')).toHaveAccessibleName(
    'Review: Priya Nair (Finance) asks to view, Payroll changes',
  );
  expect(within(rows[0]).getByRole('link')).toHaveAttribute('href', '/p/payroll-changes/access');
  expect(screen.getByText('Blocking someone')).toBeInTheDocument();
});

test('with nothing to do, says so and still lists what they can view', () => {
  render(<HomeLists home={home('ben-carter')} />);
  expect(screen.getByText('Nothing needs you right now.')).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Your processes' })).not.toBeInTheDocument();
  const list = screen.getByRole('list', { name: 'Processes you can view' });
  expect(within(list).getAllByRole('link')).toHaveLength(3);
});

test('activity quotes a comment only when it was sent', () => {
  const { unmount } = render(<HomeLists home={home('mei-lin')} />);
  expect(screen.getByText(/“We also send a welcome pack”/)).toBeInTheDocument();
  unmount();
  render(<HomeLists home={home('ben-carter')} />);
  expect(screen.queryByText(/“/)).not.toBeInTheDocument();
});
