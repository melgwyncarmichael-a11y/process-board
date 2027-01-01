import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SaveState } from '@/lib/savings';
import { PEOPLE, PROCESSES, type ProcessRecord } from '@/server/sample-data';
import { savingsView } from '@/server/savings';
import { saveSavings } from '@/server/savings-actions';
import { SavingsView } from './SavingsView';

vi.mock('@/server/savings-actions', () => ({ saveSavings: vi.fn() }));

const onboarding = PROCESSES.find((p) => p.id === 'onboarding')!;
const recruitment = PROCESSES.find((p) => p.id === 'recruitment')!;
const page = (r: ProcessRecord, who: string, step?: string) => (
  <SavingsView
    processId={r.id}
    name={r.name}
    owner="Mei Lin"
    view={savingsView(r, PEOPLE.find((p) => p.id === who)!)!}
    step={step}
  />
);
const show = (r = onboarding, who = 'mei-lin', step?: string) => render(page(r, who, step));
const total = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement!;
const box = (name: string) => screen.getByRole('textbox', { name });
const type = (name: string, value: string) => fireEvent.change(box(name), { target: { value } });
const row = (name: string) => screen.getByRole('link', { name }).closest('tr')!;
const answers = (state: Partial<SaveState>) =>
  vi.mocked(saveSavings).mockResolvedValue({ errors: {}, problems: [], revs: {}, values: {}, ...state });
const sent = () => Object.fromEntries(vi.mocked(saveSavings).mock.lastCall![1]);
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => vi.mocked(saveSavings).mockReset());

test('opens on the step with a change, with all four totals', () => {
  show();
  expect(screen.getByRole('heading', { level: 2, name: 'Email salary file to payroll' })).toBeInTheDocument();
  expect(total('Time saved a month')).toHaveTextContent('6.5 hours60.0 today, 53.6 after');
  expect(total('Cost saved a month')).toHaveTextContent('SGD 171');
  expect(total('Errors avoided a month')).toHaveTextContent('3.5');
  expect(total('Pays for itself in')).toHaveTextContent('36 monthsSGD 3,953 short after a year');
  expect(screen.getByText(/7 of 8 steps have numbers/)).toHaveTextContent('The others are left out of the totals.');
  expect(screen.getByText(/best guesses/)).toBeInTheDocument();
  expect(row('Email salary file to payroll')).toHaveTextContent('7.9 →, after: 1.5');
  expect(row('Plan first week')).toHaveTextContent('No numbers yet');
});

test('the totals follow a change, and undo puts them back', async () => {
  show();
  type('Minutes each time, what if', '9');
  expect(total('Time saved a month')).toHaveTextContent('4.0 hours');
  expect(row('Email salary file to payroll')).toHaveTextContent('Not saved');
  expect(screen.getByText("Your changes aren't saved yet.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Undo my changes' }));
  expect(total('Time saved a month')).toHaveTextContent('6.5 hours');
  expect(screen.queryByText('Not saved')).not.toBeInTheDocument();
});

test('typing the saved value again is not a change', () => {
  show();
  type('Minutes each time, what if', '9');
  type('Minutes each time, what if', '3');
  expect(screen.queryByRole('button', { name: 'Undo my changes' })).not.toBeInTheDocument();
});

test('half a number: the last totals stay, and the field says what is wrong', () => {
  show();
  type('Minutes each time, today', '');
  expect(total('Time saved a month')).toHaveTextContent('6.5 hours');
  expect(box('Minutes each time, today')).toBeInvalid();
  expect(box('Minutes each time, today')).toHaveAccessibleDescription('Today: Put in a number. Use 0 if there is none.');
  type('Goes wrong, out of 100, what if', '200');
  expect(box('Goes wrong, out of 100, what if')).toHaveAccessibleDescription(/What if: Use a number from 0 to 100\./);
  expect(total('Errors avoided a month')).toHaveTextContent('3.5');
});

test('without a what-if, changing today makes no false saving', () => {
  show(onboarding, 'mei-lin', 'chase-role');
  type('Minutes each time, today', '90');
  expect(total('Time saved a month')).toHaveTextContent('6.5 hours');
  expect(box('Minutes each time, what if')).toHaveAttribute('placeholder', '90');
});

test('a new step counts once its four numbers are in, and is not scolded before', () => {
  show(onboarding, 'mei-lin', 'plan-first-week');
  type('Minutes each time, today', '60');
  expect(box('Fees each time (SGD), today')).toBeValid();
  expect(screen.getByText(/7 of 8/)).toBeInTheDocument();
  for (const f of ['Goes wrong, out of 100', 'Minutes to put one right', 'Fees each time (SGD)']) type(`${f}, today`, '0');
  expect(screen.getByText('8 of 8 steps have numbers.')).toBeInTheDocument();
  expect(total('Time saved a month')).toHaveTextContent('85.0 today');
});

test('bad news is said in words', () => {
  show();
  type('Minutes each time, what if', '20');
  type('Goes wrong, out of 100, what if', '30');
  expect(total('Pays for itself in')).toHaveTextContent('NeverIt costs more than it saves');
  expect(screen.getByText(/These changes cost SGD/)).toHaveTextContent(
    /^These changes cost SGD 279 more a month than they save\. They take 3\.5 more hours a month\. They cause 3\.5 more errors a month\.$/,
  );
});

test('nothing saved is not called a loss', () => {
  show({ ...onboarding, savings: { ...onboarding.savings!, process: { ...onboarding.savings!.process!, monthlyCost: 0 } } });
  type('Minutes each time, what if', '');
  type('Goes wrong, out of 100, what if', '');
  expect(total('Pays for itself in')).toHaveTextContent('Not yetNothing saved yet');
  expect(screen.queryByText(/cost SGD/)).not.toBeInTheDocument();
});

test('changes stay while looking at another step, and all of them are sent, but nothing else is', async () => {
  answers({ saved: '1' });
  const { rerender } = show();
  type('Minutes each time, what if', '9');
  rerender(page(onboarding, 'mei-lin', 'chase-role'));
  expect(screen.getByRole('heading', { level: 2, name: 'Chase role and approval' })).toHaveFocus();
  type('Minutes each time, what if', '30');
  await save();
  expect(sent()).toMatchObject({
    processId: 'onboarding',
    'step:email-salary:rev': 'sample', 'step:email-salary:whatIf:minutes': '9', 'step:email-salary:how': 'measured',
    'step:chase-role:rev': 'sample', 'step:chase-role:whatIf:minutes': '30',
  });
  expect(sent()).not.toHaveProperty(['process:rev']);
  expect(await screen.findByText('Saved for everyone working on this process.')).toBeInTheDocument();
  expect(screen.queryByText('Not saved')).not.toBeInTheDocument();
});

test('someone else saved first: it says so, and saving again replaces theirs', async () => {
  answers({ problems: ['Farah Aziz changed the numbers.'], revs: { 'step:email-salary': 'theirs' } });
  show();
  type('Minutes each time, what if', '9');
  await save();
  expect(await screen.findByRole('alert')).toHaveTextContent('Farah Aziz changed the numbers.');
  await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus());
  expect(box('Minutes each time, what if')).toHaveValue('9');
  await save();
  expect(sent()).toMatchObject({ 'step:email-salary:rev': 'theirs' });
});

test('a problem in a step that is not open is named, with a link', () => {
  const { rerender } = show();
  type('Minutes each time, what if', 'x');
  rerender(page(onboarding, 'mei-lin', 'chase-role'));
  const line = screen.getByText(/Check the numbers of/);
  expect(within(line).getByRole('link', { name: 'Email salary file to payroll' })).toHaveAttribute(
    'href', '/p/onboarding/savings?step=email-salary',
  );
});

test('others can try changes but not save. Viewers see no numbers', () => {
  const { unmount } = show(onboarding, 'raj-kumar');
  type('Minutes each time, what if', '9');
  expect(total('Time saved a month')).toHaveTextContent('4.0 hours');
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  expect(screen.getByText('Only you can see these changes. They go when you leave.')).toBeInTheDocument();
  expect(screen.getByText(/Mei Lin, who owns this process/)).toBeInTheDocument();
  unmount();
  show(onboarding, 'ben-carter');
  expect(screen.getByText('This page is for people working on this process.')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

test('no numbers yet, then the first ones', () => {
  show(recruitment, 'arjun-rao');
  expect(screen.getByText('No numbers yet. Start with the step that takes the most time.')).toBeInTheDocument();
  for (const f of ['Minutes each time', 'Goes wrong, out of 100', 'Minutes to put one right', 'Fees each time (SGD)']) type(`${f}, today`, '10');
  expect(screen.getByText('Put in the numbers for the whole process to see what you would save.')).toBeInTheDocument();
  type('How often it happens a month', '4');
  expect(box('Average cost of an hour (SGD)')).toBeValid();
  type('Average cost of an hour (SGD)', '50');
  type('Cost of the changes, once (SGD)', '0');
  type('Cost of the changes, every month (SGD)', '0');
  expect(total('Time saved a month')).toHaveTextContent('0.0 hours0.7 today, 0.7 after');
});

test('numbers set aside, an outside company, and a process without a draft', () => {
  const steps = { ...onboarding.savings!.steps, gone: onboarding.savings!.steps['chase-role'] };
  const { unmount } = show({ ...onboarding, savings: { ...onboarding.savings, steps } }, 'mei-lin', 'deliver-laptop');
  expect(screen.getByText(/1 step with numbers isn't in this draft/)).toBeInTheDocument();
  expect(screen.getByText(/^TechSupply, an outside company, does this/)).toBeInTheDocument();
  unmount();
  show({ ...onboarding, draft: undefined });
  expect(screen.getByRole('link', { name: 'Go to the draft' })).toBeInTheDocument();
});

test('the totals are read out once, after typing stops', () => {
  vi.useFakeTimers();
  show();
  const said = () => document.querySelector('[aria-live]')!.textContent;
  act(() => vi.advanceTimersByTime(2000));
  expect(said()).toBe('');
  type('Minutes each time, what if', '1');
  act(() => vi.advanceTimersByTime(500));
  type('Minutes each time, what if', '12');
  act(() => vi.advanceTimersByTime(900));
  expect(said()).toBe('');
  act(() => vi.advanceTimersByTime(200));
  expect(said()).toMatch(/^Time saved a month: 2\.7 hours\./);
  vi.useRealTimers();
});

test('undo also takes away what was said about the last save', async () => {
  answers({ problems: ['Farah Aziz changed the numbers.'] });
  show();
  type('Minutes each time, what if', '9');
  await save();
  expect(await screen.findByText('Farah Aziz changed the numbers.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Undo my changes' }));
  type('Minutes each time, what if', '8');
  expect(screen.queryByText('Farah Aziz changed the numbers.')).not.toBeInTheDocument();
});

test.each(['abc', ''])('“%s” in a step that has left the draft does not stop the rest from being saved', async (wrong) => {
  answers({ saved: 'x' });
  const { rerender } = show(onboarding, 'mei-lin', 'deliver-laptop');
  type('Fees each time (SGD), today', wrong);
  const later = structuredClone(onboarding);
  later.draft!.steps = later.draft!.steps.filter((s) => s.id !== 'deliver-laptop');
  rerender(page(later, 'mei-lin', 'offer-signed'));
  type('Minutes each time, today', '11');
  await save();
  expect(sent()).toMatchObject({ 'step:offer-signed:today:minutes': '11' });
  expect(Object.keys(sent()).filter((k) => k.startsWith('step:deliver-laptop'))).toEqual([]);
});

test('good numbers for a step that has left the draft are still sent', async () => {
  answers({ saved: 'x' });
  const { rerender } = show(onboarding, 'mei-lin', 'deliver-laptop');
  type('Fees each time (SGD), today', '40');
  const later = structuredClone(onboarding);
  later.draft!.steps = later.draft!.steps.filter((s) => s.id !== 'deliver-laptop');
  rerender(page(later, 'mei-lin', 'offer-signed'));
  await save();
  expect(sent()).toMatchObject({ 'step:deliver-laptop:today:fees': '40' });
});
