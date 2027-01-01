import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { groupFor, groupsFor } from '@/server/groups';
import { GROUPS, PEOPLE, PROCESSES } from '@/server/sample-data';
import { ChooseProcesses } from './ChooseProcesses';
import { GroupForm } from './GroupForm';
import { GroupList } from './GroupList';
import { GroupSettings } from './GroupSettings';
import { GroupView } from './GroupView';

vi.mock('@/server/group-actions', () => ({ chooseProcesses: vi.fn(), removeGroup: vi.fn(), renameGroup: vi.fn() }));

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const seenBy = (id: string) => groupFor(person(id), 'new-starters-sample', GROUPS, PROCESSES)!;
const links = () => screen.getAllByRole('link').map((a) => a.textContent);

test('its creator can map, choose and manage', () => {
  render(<GroupView group={seenBy('mei-lin')} />);
  expect(screen.getByRole('heading', { level: 1, name: 'New starters' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Map a new process' })).toHaveAttribute(
    'href',
    '/processes/new?group=new-starters-sample',
  );
  expect(links()).toEqual(expect.arrayContaining(['Choose processes', 'Group settings']));
  const table = within(screen.getByRole('table', { name: 'Processes' }));
  expect(table.getAllByRole('row')).toHaveLength(3);
  expect(table.queryByRole('columnheader', { name: 'Process area' })).not.toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Needs you' })).toBeInTheDocument();
});

test('someone who owns nothing there can only map a new process', () => {
  render(<GroupView group={seenBy('raj-kumar')} />);
  expect(links()).toContain('Map a new process');
  expect(links()).not.toContain('Choose processes');
  expect(links()).not.toContain('Group settings');
});

test('a group with nothing to open explains itself', () => {
  render(<GroupView group={{ ...seenBy('mei-lin'), rows: [], tasks: [] }} />);
  expect(screen.getByRole('heading', { name: 'Nothing you can open here yet' })).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

test('the list says how much you can open, or what groups are for', () => {
  const { unmount } = render(<GroupList groups={groupsFor(person('raj-kumar'), GROUPS, PROCESSES)} />);
  expect(screen.getByRole('listitem')).toHaveTextContent('New starters Hire to retire · 1 process you can open');
  unmount();
  render(<GroupList groups={[]} />);
  expect(screen.getByText("Groups keep related processes together. You can't see any yet.")).toBeInTheDocument();
});

test('the choices are ticked when in the group, and say when they are in another', () => {
  const group = seenBy('mei-lin');
  group.choices[1] = { id: 'payroll-changes', name: 'Payroll changes', inGroup: false, elsewhere: 'Pay' };
  render(<ChooseProcesses group={group} />);
  expect(screen.getByRole('checkbox', { name: 'Onboarding' })).toBeChecked();
  const payroll = screen.getByRole('checkbox', { name: 'Payroll changes' });
  expect(payroll).not.toBeChecked();
  expect(payroll).toHaveAccessibleDescription('Now in Pay. Ticking it moves it here.');
});

test('removing asks first, in the same words whatever the group holds', () => {
  const { container, unmount } = render(<GroupSettings group={seenBy('mei-lin')} removing />);
  expect(screen.getByRole('heading', { name: 'Remove New starters?' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Remove group' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Keep it' })).toHaveAttribute('href', '/groups/new-starters-sample');
  const words = container.textContent;
  unmount();
  const empty = { ...seenBy('mei-lin'), rows: [], tasks: [], choices: [] };
  expect(render(<GroupSettings group={empty} removing />).container.textContent).toBe(words);
});

test('a problem is tied to its field, and what was typed stays', async () => {
  const action = vi.fn(async () => ({ values: { name: '', area: '' }, errors: { area: 'Choose a process area.' } }));
  render(
    <GroupForm
      action={action}
      start={{ name: '', area: '' }}
      hidden={{ attempt: 'a' }}
      areas={['Hire to retire']}
      submit="Make group"
      cancel="/groups"
    />,
  );
  await userEvent.type(screen.getByRole('textbox', { name: 'What is the group called?' }), 'Leavers');
  await userEvent.click(screen.getByRole('button', { name: 'Make group' }));
  const area = screen.getByRole('combobox', { name: 'Which process area is it in?' });
  expect(await screen.findByText('Choose a process area.')).toBeInTheDocument();
  await waitFor(() => expect(area).toHaveFocus());
  expect(area).toHaveAccessibleDescription(/Choose a process area\./);
  expect(screen.getByRole('textbox')).toHaveValue('Leavers');
});
