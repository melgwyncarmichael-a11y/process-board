import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createProcess } from '@/server/create-process';
import { optionsFor } from '@/server/new-process';
import { PEOPLE } from '@/server/sample-data';
import { NewProcessForm } from './NewProcessForm';

const GROUPS = [{ id: 'g1', name: 'New starters', area: 'Hire to retire' }];

vi.mock('@/server/create-process', () => ({ createProcess: vi.fn() }));
const create = vi.mocked(createProcess);
const show = () => render(<NewProcessForm options={optionsFor(PEOPLE[0])} attempt="attempt-1" />);

beforeEach(() => {
  create.mockReset();
});

test('starts on Team with your own team, and never offers you as approver', () => {
  show();
  expect(screen.getByRole('radio', { name: /Team/ })).toBeChecked();
  const ticked = screen.getAllByRole('checkbox').filter((c) => (c as HTMLInputElement).checked);
  expect(ticked.map((c) => c.getAttribute('value'))).toEqual(['HR']);
  const approvers = within(screen.getByRole('combobox', { name: 'Who approves the finished map?' }));
  expect(approvers.getAllByRole('option')[0]).toHaveTextContent('Choose later');
  expect(approvers.getByRole('option', { name: 'Daniel Ong, Head of HR' })).toBeInTheDocument();
  expect(approvers.queryByRole('option', { name: /Mei Lin/ })).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'What is the process called?' })).toHaveAccessibleDescription(
    "Everyone at your company can see this name, even if the process is restricted. Keep private details out of it.",
  );
});

test('shows every problem at its field, keeps what was typed and goes to the first one', async () => {
  create.mockImplementation(async (_, form) => ({
    values: { name: '', area: '', level: 'team', teams: [], approverId: '', groupId: '' },
    errors: {
      area: 'Choose a process area.',
      teams: 'Choose at least one team.',
      approverId: String(form.get('name')) && 'Choose an approver from the list.',
    },
  }));
  show();
  await userEvent.type(screen.getByRole('textbox'), 'Laptops');
  await userEvent.click(screen.getByRole('checkbox', { name: 'HR' }));
  await userEvent.click(screen.getByRole('button', { name: 'Create and add sources' }));

  await screen.findByText('Choose a process area.');
  const area = screen.getByRole('combobox', { name: 'Which process area is it in?' });
  expect(area).toHaveAccessibleDescription('Choose a process area.');
  expect(area).toBeInvalid();
  await waitFor(() => expect(area).toHaveFocus());
  expect(screen.getByText('Choose at least one team.')).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveValue('Laptops');
  expect(screen.getByRole('checkbox', { name: 'HR' })).not.toBeChecked();
});

test('sending twice sends one form', async () => {
  let finish = () => {};
  create.mockImplementation((previous) => new Promise((resolve) => (finish = () => resolve(previous))));
  const { container } = show();
  const form = container.querySelector('form')!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(await screen.findByRole('button', { name: 'Creating…' })).toHaveAttribute('aria-disabled', 'true');
  expect(create).toHaveBeenCalledTimes(1);
  expect(create.mock.calls[0][1].get('attempt')).toBe('attempt-1');
  await act(async () => finish());
});

test('asks about groups only if there are some, and starts with the one you came from', () => {
  const { unmount } = show();
  expect(screen.queryByRole('combobox', { name: 'Which group is it in?' })).not.toBeInTheDocument();
  unmount();
  render(<NewProcessForm options={optionsFor(PEOPLE[0], GROUPS)} attempt="a" groupId="g1" />);
  expect(screen.getByRole('combobox', { name: 'Which group is it in?' })).toHaveDisplayValue(
    'New starters (Hire to retire)',
  );
  expect(screen.getByRole('combobox', { name: 'Which process area is it in?' })).toHaveValue('Hire to retire');
});

test('ignores a group you came from but cannot see', () => {
  render(<NewProcessForm options={optionsFor(PEOPLE[0], GROUPS)} attempt="a" groupId="nope" />);
  expect(screen.getByRole('combobox', { name: 'Which group is it in?' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Which process area is it in?' })).toHaveValue('');
});
