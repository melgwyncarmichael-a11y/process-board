import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { redirect } from 'next/navigation';
import { Component, type ReactNode } from 'react';
import { GroupForm } from '@/components/groups/GroupForm';
import { NewProcessForm } from '@/components/new-process/NewProcessForm';
import { AnswerBox } from '@/components/questions/AnswerBox';
import { PassOn } from '@/components/questions/PassOn';
import { SavingsView } from '@/components/savings/SavingsView';
import { CompanyForm } from '@/components/sources/CompanyForm';
import { RecordPermission } from '@/components/sources/RecordPermission';
import { ShowToAi } from '@/components/sources/ShowToAi';
import { optionsFor } from '@/server/new-process';
import { PEOPLE, PROCESSES } from '@/server/sample-data';
import { savingsView } from '@/server/savings';

const lost = vi.hoisted(() => async () => {
  throw new TypeError('Failed to fetch');
});
vi.mock('@/server/create-process', () => ({ createProcess: lost }));
vi.mock('@/server/company-actions', () => ({ addCompany: lost }));
vi.mock('@/server/source-actions', () => ({ recordPermission: lost }));
vi.mock('@/server/privacy-actions', () => ({ showToAi: lost }));
vi.mock('@/server/savings-actions', () => ({ saveSavings: lost }));
vi.mock('@/server/question-actions', () => ({ sendAnswer: lost, passOn: lost, saveUnsent: lost }));

const MESSAGE = 'This may not have been sent. Your changes are still here. Check your connection, then try again.';
const mei = PEOPLE.find((p) => p.id === 'mei-lin')!;
const onboarding = PROCESSES.find((p) => p.id === 'onboarding')!;
const people = [{ id: 'a', label: 'Ana' }, { id: 'b', label: 'Ben' }];
const source = { id: 's1', name: 'Chat', visibleKey: '', sees: '', asksAgain: false, usedInSteps: 0 };

/** Stands in for the error page, and keeps what reached it. */
class Boundary extends Component<{ children: ReactNode }, { error?: unknown }> {
  state: { error?: unknown } = {};
  static getDerivedStateFromError = (error: unknown) => ({ error });
  render() {
    return this.state.error ? <p>Broke: {String((this.state.error as { digest?: string }).digest)}</p> : this.props.children;
  }
}

test.each<[string, ReactNode, string, string]>([
  ['a new process', <NewProcessForm key="" options={optionsFor(mei)} attempt="a" />, 'What is the process called?', 'Create and add sources'],
  ['a company', <CompanyForm key="" processId="p" />, 'What do they do?', 'Add company'],
  ['permission', <RecordPermission key="" processId="p" source={source} />, 'How did they agree?', 'Save'],
  ['a reason', <ShowToAi key="" processId="p" source={source} what="pay" />, 'Why does the AI need them?', 'Let the AI see them'],
  ['an answer', <AnswerBox key="" processId="p" list={false} question={{ id: 'q' }} />, 'Your answer', 'Send answer'],
  [
    'savings',
    <SavingsView key="" processId="p" name="Onboarding" owner="Mei Lin" view={savingsView(onboarding, mei)!} />,
    'Average cost of an hour (SGD)',
    'Save',
  ],
])('%s: what was typed stays when the connection drops', async (_, ui, field, button) => {
  render(<Boundary>{ui}</Boundary>);
  const input = screen.getByRole('textbox', { name: field });
  await userEvent.clear(input);
  await userEvent.type(input, '77');
  await userEvent.click(screen.getByRole('button', { name: button }));
  expect(await screen.findByText(MESSAGE)).toHaveAttribute('role', 'alert');
  expect(screen.getByRole('textbox', { name: field })).toHaveValue('77');
  expect(screen.getByRole('button', { name: button })).not.toHaveAttribute('aria-disabled', 'true');
});

test('passing a question on: the person chosen stays', async () => {
  render(
    <Boundary>
      <PassOn processId="p" processName="Onboarding" list={false} id="q" people={people} backHref="/" />
    </Boundary>,
  );
  await userEvent.selectOptions(screen.getByRole('combobox'), 'Ben');
  await userEvent.click(screen.getByRole('button', { name: 'Ask them' }));
  expect(await screen.findByText(MESSAGE)).toBeInTheDocument();
  expect(screen.getByRole('combobox')).toHaveValue('b');
});

describe('the sender itself', () => {
  type Action = Parameters<typeof GroupForm>[0]['action'];
  const show = (action: Action) =>
    render(
      <Boundary>
        <GroupForm action={action} start={{ name: 'Leavers', area: '' }} hidden={{}} submit="Save" cancel="/" />
      </Boundary>,
    );
  const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

  test('the message goes while trying again, and stays away once it worked', async () => {
    let answer: (state: Awaited<ReturnType<Action>>) => void;
    const action = vi.fn<Action>().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    action.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    show(action);
    await save();
    expect(await screen.findByText(MESSAGE)).toBeInTheDocument();
    await save();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    await act(async () => answer({ values: { name: 'Leavers', area: '' }, errors: { name: 'Taken.' } }));
    expect(screen.getByText('Taken.')).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  test('going to another page afterwards is not mistaken for a lost connection', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    show(async () => redirect('/groups/1'));
    await save();
    expect(await screen.findByText(/Broke: NEXT_REDIRECT.*\/groups\/1/)).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });
});
