import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SourcesView as View } from '@/lib/sources';
import { PEOPLE, PROCESSES, type ProcessRecord } from '@/server/sample-data';
import { addSources } from '@/server/source-actions';
import { sourcesFor } from '@/server/sources';
import { AddSources } from './AddSources';
import { RemoveSource } from './RemoveSource';
import { ShowToAi } from './ShowToAi';
import { SourceTable } from './SourceTable';
import { SourcesView } from './SourcesView';

vi.mock('@/server/source-actions', () => ({
  addSources: vi.fn(),
  answerConsent: vi.fn(),
  recordPermission: vi.fn(async () => ({ values: { note: '' }, errors: { note: 'Say how they agreed.' } })),
  removeSource: vi.fn(),
}));

vi.mock('@/server/privacy-actions', () => ({
  hideFromAi: vi.fn(),
  showToAi: vi.fn(async () => ({ values: { reason: '' }, errors: { reason: 'Say why.' } })),
}));
vi.mock('@/server/company-actions', () => ({
  addCompany: vi.fn(async () => ({ values: { name: '', does: '' }, errors: {}, added: 'Clean Co' })),
  removeCompany: vi.fn(),
}));

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const seenBy = (id: string, process = 'onboarding'): View =>
  sourcesFor(PROCESSES.find((p) => p.id === process)!, person(id))!;
const file = (name: string, size = 3_200_000) => {
  const made = new File(['x'], name);
  Object.defineProperty(made, 'size', { value: size });
  return made;
};
const send = vi.mocked(addSources);

beforeEach(() => {
  send.mockReset().mockResolvedValue({ errors: {} });
});

function renderAdd() {
  const view = seenBy('mei-lin');
  const { container } = render(
    <AddSources processId="onboarding" taken={view.rows!.map((r) => r.name)} colleagues={view.colleagues} />,
  );
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { input, choose: (...files: File[]) => userEvent.upload(input, files) };
}
const group = (name: string) => within(screen.getByRole('group', { name }));

test('the table says who agreed and what is on hold, with a word beside each icon', () => {
  render(<SourceTable processId="onboarding" rows={seenBy('mei-lin').rows!} />);
  const table = screen.getByRole('table', { name: 'Sources' });
  expect(within(table).getAllByRole('row')).toHaveLength(6);
  const row = screen.getByRole('row', { name: /IT ticket export/ });
  expect(row).toHaveTextContent(/140 rows, last 90 days.*Tickets.*Waiting for Raj Kumar.*On hold/);
  expect(within(row).getByRole('link', { name: 'Remove IT ticket export' })).toHaveAttribute(
    'href',
    '/p/onboarding/sources/s5/remove',
  );
  for (const svg of table.querySelectorAll('svg')) expect(svg.parentElement!.textContent!.trim()).not.toBe('');
});

test('transcribing shows how far it is, in words too', () => {
  render(<SourceTable processId="payroll-changes" rows={seenBy('mei-lin', 'payroll-changes').rows!} />);
  expect(screen.getByRole('row', { name: /Month-end voice note/ })).toHaveTextContent('Transcribing, 60%');
});

test('someone who can only look can preview, and change nothing', () => {
  render(<SourceTable processId="onboarding" rows={seenBy('daniel-ong').rows!} />);
  const links = screen.getAllByRole('link').map((a) => a.textContent);
  expect(links).toHaveLength(4);
  for (const link of links) expect(link).toMatch(/^See what the AI sees/);
});

test('the file box has no name and is in no form, so files cannot be sent', () => {
  const { input } = renderAdd();
  expect(input).not.toHaveAttribute('name');
  expect(input.closest('form')).toBeNull();
});

test('good and bad files are checked, and only the good one is sent', async () => {
  const { choose } = renderAdd();
  await choose(file('Laptops.zip'), file('Payroll Q3.xlsb'), file('onboarding sop V3', 5));
  expect(screen.getByRole('heading', { name: 'Check before adding' })).toHaveFocus();
  expect(screen.getByText(/Save it as \.xlsx or \.csv/)).toBeInTheDocument();

  const laptops = group('Laptops.zip');
  expect(laptops.getByRole('combobox', { name: 'Type' })).toHaveValue('chat');
  await userEvent.selectOptions(laptops.getByRole('combobox', { name: 'Type' }), 'tickets');
  expect(laptops.queryByRole('checkbox')).not.toBeInTheDocument();
  await userEvent.click(laptops.getByRole('radio', { name: /Colleagues/ }));
  await userEvent.click(laptops.getByRole('checkbox', { name: 'Raj Kumar, IT' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add 1 source' }));

  expect(send).toHaveBeenCalledExactlyOnceWith(
    'onboarding',
    [{ name: 'Laptops.zip', kind: 'tickets', bytes: 3_200_000, whose: 'colleagues', people: ['raj-kumar'] }],
    expect.any(String),
  );
  expect(await screen.findByText('Added 1 source.')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Laptops.zip' })).not.toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Payroll Q3.xlsb' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Add \d/ })).not.toBeInTheDocument();
});

test('a missing answer stops only that file, and moves you to it', async () => {
  const { choose } = renderAdd();
  await choose(file('a.pdf'), file('b.pdf'));
  await userEvent.click(group('a.pdf').getByRole('radio', { name: /official document/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Add 2 sources' }));
  await waitFor(() => expect(send).toHaveBeenCalledOnce());
  expect(send.mock.calls[0][1].map((i) => i.name)).toEqual(['a.pdf']);
  expect(await screen.findByText('Say whose words are in it.')).toBeInTheDocument();
  await waitFor(() => expect(group('b.pdf').getByRole('radio', { name: 'Only mine' })).toHaveFocus());
});

test("the server's answer is shown beside the file, and what was chosen stays", async () => {
  send.mockResolvedValue({ errors: { 1: { field: 'file', text: "There's already a source called b.pdf." } } });
  const { choose } = renderAdd();
  await choose(file('a.pdf'), file('b.pdf'));
  for (const name of ['a.pdf', 'b.pdf']) {
    await userEvent.click(group(name).getByRole('radio', { name: 'Only mine' }));
  }
  await userEvent.click(screen.getByRole('button', { name: 'Add 2 sources' }));
  expect(await screen.findByText("There's already a source called b.pdf.")).toBeInTheDocument();
  expect(screen.getByText('Added 1 source.')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'a.pdf' })).not.toBeInTheDocument();
});

test('if sending fails, everything stays and says so', async () => {
  send.mockRejectedValue(new Error('offline'));
  const { choose } = renderAdd();
  await choose(file('a.pdf'));
  await userEvent.click(group('a.pdf').getByRole('radio', { name: 'Only mine' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add 1 source' }));
  expect(await screen.findByText("We couldn't tell if this was added. Check your connection, then try again.")).toBeInTheDocument();
  expect(group('a.pdf').getByRole('radio', { name: 'Only mine' })).toBeChecked();
});

test('the same file twice, more than 20, and a folder', async () => {
  const { choose } = renderAdd();
  await choose(file('a.pdf'), file('A.pdf'));
  expect(screen.getByText(/already a source called a\.pdf/)).toBeInTheDocument();
  await choose(...Array.from({ length: 19 }, (_, i) => file(`${i}.pdf`)));
  expect(screen.getByText('You can add 20 files at a time. Add these first, then the rest.')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: '18.pdf' })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  const folder = { kind: 'file', getAsFile: () => file('Old chats', 96), webkitGetAsEntry: () => ({ isDirectory: true }) };
  fireEvent.drop(screen.getByText('Drop files here').parentElement!.parentElement!, { dataTransfer: { items: [folder] } });
  expect(screen.getByText('This is a folder. Add the files inside it instead.')).toBeInTheDocument();
});

test('pasted text sends its title and number of words, never the words', async () => {
  renderAdd();
  await userEvent.click(screen.getByRole('button', { name: 'Paste text' }));
  await userEvent.click(screen.getByRole('button', { name: 'Check it' }));
  expect(screen.getByText('Give it a title, such as "Chat with IT, 2 December".')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Title' })).toHaveFocus();
  await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'onboarding sop v3');
  await userEvent.click(screen.getByRole('button', { name: 'Check it' }));
  expect(screen.getByText(/already a source called Onboarding SOP v3\. Use another title/)).toBeInTheDocument();
  await userEvent.clear(screen.getByRole('textbox', { name: 'Title' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Chat with IT');
  await userEvent.click(screen.getByRole('button', { name: 'Check it' }));
  expect(screen.getByText('Paste some text first.')).toBeInTheDocument();
  await userEvent.type(screen.getByRole('textbox', { name: 'Text' }), 'Laptop pls, secret');
  await userEvent.click(screen.getByRole('button', { name: 'Check it' }));
  await userEvent.click(group('Chat with IT').getByRole('radio', { name: 'Only mine' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add 1 source' }));
  expect(send.mock.calls[0][1]).toEqual([{ name: 'Chat with IT', kind: 'chat', words: 3, whose: 'mine', people: [] }]);
  expect(JSON.stringify(send.mock.calls)).not.toContain('secret');
});

test('with nobody to ask, says so', async () => {
  const { container } = render(<AddSources processId="p" taken={[]} colleagues={[]} />);
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, file('a.pdf'));
  await userEvent.click(screen.getByRole('radio', { name: /Colleagues/ }));
  expect(screen.getByText(/No one else can open this process yet/)).toBeInTheDocument();
});


/** Onboarding with phone numbers in the HR–IT chat visible to the AI. */
const shown: ProcessRecord = {
  ...PROCESSES[0],
  sources: PROCESSES[0].sources.map((s, i) =>
    i === 0 ? { ...s, visible: [{ id: 'v1', what: 'contact', by: 'mei-lin', reason: 'To see who gets called' }] } : s,
  ),
};
const pageOf = (record: ProcessRecord, id: string, open: { previewing?: string; changed?: boolean } = {}) =>
  render(<SourcesView processId="onboarding" name="Onboarding" view={sourcesFor(record, person(id))!} {...open} />);
const panel = () => within(screen.getByRole('region', { name: 'Before the AI reads anything' }));

const page = (id: string, process = 'onboarding', open: { answering?: string; permitting?: string; previewing?: string } = {}) =>
  render(<SourcesView processId={process} name="Onboarding" view={seenBy(id, process)} {...open} />);

test('Raj is asked first, told who added it and what it is for', () => {
  page('raj-kumar');
  const ask = within(screen.getByRole('region', { name: 'Can IT ticket export be used to map Onboarding?' }));
  expect(ask.getByText(/Mei Lin added it\./)).toBeInTheDocument();
  expect(ask.getByText(/not for performance reviews/)).toBeInTheDocument();
  expect(ask.getAllByRole('button').map((b) => b.textContent)).toEqual(['Yes, use it', "No, don't use it"]);
  // He verifies, so he can't add sources.
  expect(screen.queryByText('Drop files here')).not.toBeInTheDocument();
});

test('the owner is not asked for someone else', () => {
  page('mei-lin');
  expect(screen.queryByRole('button', { name: 'Yes, use it' })).not.toBeInTheDocument();
  expect(screen.getByText('Drop files here')).toBeInTheDocument();
});

test('an answer can be changed later, but only your own', () => {
  const { unmount } = page('raj-kumar');
  expect(screen.getByRole('link', { name: 'Change my answer about HR–IT onboarding chat' })).toHaveAttribute(
    'href',
    '/p/onboarding/sources?answer=s1',
  );
  unmount();
  const again = page('raj-kumar', 'onboarding', { answering: 's1' });
  expect(screen.getByRole('region', { name: /Can HR–IT onboarding chat be used/ })).toHaveTextContent('You said yes.');
  // s4 is Arjun's.
  again.unmount();
  page('raj-kumar', 'onboarding', { answering: 's4' });
  expect(screen.queryByRole('region', { name: /voice note/ })).not.toBeInTheDocument();
});

test('a viewer sees how many sources there are, and only the ones with their words', () => {
  const view: View = {
    ...seenBy('ben-carter'),
    asked: [{ id: 'x', name: 'Sales chat', addedBy: 'Mei Lin', answer: 'given', before: false, shows: [], hidden: 'x', visible: '' }],
  };
  render(<SourcesView processId="onboarding" name="Onboarding" view={view} />);
  expect(screen.getByText('This process has 5 sources. Only people working on it can see what they are.')).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  const yours = within(screen.getByRole('list', { name: 'Sources with your words in them' }));
  expect(yours.getByRole('listitem')).toHaveTextContent('Sales chat You agreed');
  expect(yours.getByRole('link', { name: 'Change my answer about Sales chat' })).toBeInTheDocument();
});

test('writing down how someone outside agreed', async () => {
  page('mei-lin', 'payroll-changes', { permitting: 's3' });
  const box = screen.getByRole('textbox', { name: 'How did they agree?' });
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Say how they agreed.')).toBeInTheDocument();
  await waitFor(() => expect(box).toHaveFocus());
  expect(box).toHaveAccessibleDescription(/Say how they agreed\./);
});

test('no box for a source that needs no such note', () => {
  page('mei-lin', 'payroll-changes', { permitting: 's1' });
  expect(screen.queryByRole('textbox', { name: 'How did they agree?' })).not.toBeInTheDocument();
});

test.each([
  [1, "1 open question rests on it. It'll go too, with anything people have typed."],
  [2, "2 open questions rest on it. They'll go too, with anything people have typed."],
])('removing says when %i open questions go too', (openQuestions, message) => {
  const [source] = seenBy('mei-lin').rows!;
  const { unmount } = render(<RemoveSource processId="onboarding" source={{ ...source, openQuestions }} />);
  expect(screen.getByText(message)).toBeInTheDocument();
  unmount();
  render(<RemoveSource processId="onboarding" source={{ ...source, openQuestions: 0 }} />);
  expect(screen.queryByText(/open question/)).not.toBeInTheDocument();
});

test('removing asks first, and says when a draft used it', () => {
  const [used, , , , unused] = seenBy('mei-lin').rows!;
  const { unmount } = render(<RemoveSource processId="onboarding" source={used} />);
  expect(screen.getByRole('heading', { name: 'Remove HR–IT onboarding chat?' })).toBeInTheDocument();
  expect(screen.getByText("4 steps in draft 3 use its words. They'll lose that evidence.")).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Keep it' })).toHaveAttribute('href', '/p/onboarding/sources');
  unmount();
  // Read, but no step quotes it.
  const sop = render(<RemoveSource processId="onboarding" source={seenBy('mei-lin').rows![2]} />);
  expect(screen.getByText("Draft 3 already used this source. The draft won't change.")).toBeInTheDocument();
  sop.unmount();
  render(<RemoveSource processId="onboarding" source={unused} />);
  expect(screen.queryByText(/already used|use its words/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Remove it' })).toBeInTheDocument();
});

test('outside companies: the owner can add and remove them', async () => {
  page('mei-lin');
  const aside = within(screen.getByRole('region', { name: 'Outside companies' }));
  expect(aside.getByRole('listitem')).toHaveTextContent('TechSupply Delivers laptops');
  expect(aside.getByRole('button', { name: 'Remove TechSupply' })).toBeInTheDocument();
  const name = aside.getByRole('textbox', { name: 'Company name' });
  await userEvent.type(name, 'Clean Co');
  await userEvent.type(aside.getByRole('textbox', { name: 'What do they do?' }), 'Prepares the desk');
  await userEvent.click(aside.getByRole('button', { name: 'Add company' }));
  expect(await aside.findByText('Added Clean Co.')).toBeInTheDocument();
  await waitFor(() => expect(name).toHaveFocus());
  expect(name).toHaveValue('');
});

test('outside companies: a verifier can only read them, and a viewer is not told', () => {
  const { unmount } = page('raj-kumar');
  const aside = within(screen.getByRole('region', { name: 'Outside companies' }));
  expect(aside.getByText('TechSupply')).toBeInTheDocument();
  expect(aside.queryByRole('button')).not.toBeInTheDocument();
  unmount();
  page('ben-carter');
  expect(screen.queryByText('Outside companies')).not.toBeInTheDocument();
});

test('the preview starts with everything hidden, in words', () => {
  page('mei-lin');
  expect(panel().getByText('HR–IT onboarding chat')).toBeInTheDocument();
  expect(panel().getByText(/Hi Raj, new joiner/)).toHaveTextContent('new joiner NAME, hidden starts Monday');
  expect(panel().getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'Names of new joiners and outside people Hidden Turn off… names of new joiners and outside people',
    'Salary, ID and bank details Hidden Turn off… salary, ID and bank details',
    'Phone numbers and email addresses Hidden Turn off… phone numbers and email addresses',
  ]);
  expect(panel().getByRole('link', { name: 'Turn off… salary, ID and bank details' })).toHaveAttribute(
    'href',
    '/p/onboarding/sources/s1/show?what=pay',
  );
  expect(screen.getByRole('row', { name: /Offer accepted/ })).toHaveTextContent('Salary and bank details hidden');
});

test('one that is turned off says so, with who and why, and can be hidden again', () => {
  const [chat, ...rest] = shown.sources;
  const people = [{ personId: 'raj-kumar', answer: 'given' as const, covers: ['contact' as const] }];
  pageOf({ ...shown, sources: [{ ...chat, consent: { type: 'people', people } }, ...rest] }, 'mei-lin');
  expect(panel().getByText(/Still no form/)).toHaveTextContent('Call me on PHONE, visible to the AI');
  expect(panel().getByText('Visible to the AI')).toBeInTheDocument();
  expect(panel().getByText('Turned off by Mei Lin: “To see who gets called”')).toBeInTheDocument();
  expect(panel().getByRole('button', { name: 'Hide again phone numbers and email addresses' })).toBeInTheDocument();
  expect(screen.getByRole('row', { name: /HR–IT onboarding chat/ })).toHaveTextContent(
    '1 name hidden 3 phone numbers visible to the AI',
  );
});

test('someone who may not change it sees the settings without controls', () => {
  pageOf(shown, 'daniel-ong');
  expect(panel().getAllByRole('listitem')).toHaveLength(3);
  expect(panel().queryByRole('button')).not.toBeInTheDocument();
  expect(panel().queryByRole('link')).not.toBeInTheDocument();
});

test.each([
  ['s2', 'Offer accepted: add to payroll', /Monthly salary/],
  ['s5', 'IT ticket export', 'Nothing is read until everyone has agreed.'],
  ['made-up', 'HR–IT onboarding chat', /Hi Raj/],
])('previewing %s shows %s', (previewing, name, words) => {
  page('mei-lin', 'onboarding', { previewing });
  expect(panel().getByText(name)).toBeInTheDocument();
  expect(panel().getByText(words)).toBeInTheDocument();
});

test('says why there is no preview', () => {
  const first = page('mei-lin', 'payroll-changes', { previewing: 's2' });
  expect(panel().getByText('Nothing to preview until the transcript is ready.')).toBeInTheDocument();
  const added = { id: 'n', name: 'a.pdf', kind: 'document' as const, size: '1 KB', addedBy: 'mei-lin', consent: { type: 'not_needed' as const } };
  first.unmount();
  const { unmount } = pageOf({ ...PROCESSES[0], sources: [added] }, 'mei-lin');
  expect(panel().getByText("This version doesn't open files you add, so there is nothing to preview.")).toBeInTheDocument();
  unmount();
  pageOf({ ...PROCESSES[0], sources: [] }, 'mei-lin');
  expect(panel().getByText('Add a source to see what the AI would see.')).toBeInTheDocument();
});

test('everyone who can open the page sees the promises; a viewer gets no preview', () => {
  page('ben-carter');
  const promises = within(screen.getByRole('region', { name: 'Promises shown to everyone whose words are used' }));
  expect(promises.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'The map is for improving work, not for performance reviews.',
    'Pain points are grouped; nothing shown from fewer than three people.',
    'Role changes are discussed with the people affected first.',
  ]);
  expect(screen.queryByText('Before the AI reads anything')).not.toBeInTheDocument();
});

test('a first request says what stays hidden, and makes the promises', () => {
  page('raj-kumar');
  const ask = screen.getByRole('region', { name: /Can IT ticket export be used/ });
  expect(ask).toHaveTextContent(
    'Hidden from the AI: names of new joiners and outside people; salary, ID and bank details; phone numbers and email addresses.',
  );
  expect(within(ask).getAllByRole('listitem')).toHaveLength(3);
});

test('being asked again says what changed, who chose it and why', () => {
  pageOf(shown, 'raj-kumar', { changed: true });
  const ask = screen.getByRole('region', { name: /Can HR–IT onboarding chat be used/ });
  expect(ask).toHaveTextContent(
    'Since then, Mei Lin chose to let the AI see phone numbers and email addresses in it. The reason: “To see who gets called”',
  );
  expect(ask).toHaveTextContent('You said yes before.');
  expect(ask).toHaveTextContent('Still hidden: names of new joiners and outside people; salary, ID and bank details.');
  expect(ask.querySelector('input[name="visible"]')).toHaveValue('v1');
  expect(screen.getByText('What the AI can see changed while your page was open. Please check it, then answer again.')).toBeInTheDocument();
});

test('turning one off says who it affects, and needs a reason', async () => {
  const [chat, email, sop] = seenBy('mei-lin').rows!;
  const first = render(<ShowToAi processId="onboarding" source={chat} what="contact" />);
  expect(screen.getByRole('heading', { name: 'Let the AI see phone numbers and email addresses?' })).toBeInTheDocument();
  expect(screen.getByText(/Everyone else who agreed to this source is asked again/)).toBeInTheDocument();
  expect(
    screen.getByText('Draft 3 read it with these hidden. Its words disappear from the map until everyone agrees.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Keep them hidden' })).toHaveAttribute('href', '/p/onboarding/sources?preview=s1');
  const reason = screen.getByRole('textbox', { name: 'Why does the AI need them?' });
  await userEvent.click(screen.getByRole('button', { name: 'Let the AI see them' }));
  expect(await screen.findByText('Say why.')).toBeInTheDocument();
  await waitFor(() => expect(reason).toHaveFocus());
  first.unmount();
  // Only Mei's own words, or no one's: nobody to ask.
  for (const source of [email, sop]) {
    const { unmount } = render(<ShowToAi processId="onboarding" source={source} what="pay" />);
    expect(screen.queryByText(/asked again/)).not.toBeInTheDocument();
    expect(screen.getByText("Draft 3 read it with these hidden. That draft won't change.")).toBeInTheDocument();
    unmount();
  }
});

test('files chosen while others are being added are kept', async () => {
  let finish!: (result: { errors: Record<number, never> }) => void;
  send.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const { container } = render(<AddSources processId="onboarding" taken={[]} colleagues={[]} />);
  const choose = (name: string) => userEvent.upload(container.querySelector<HTMLInputElement>('input[type=file]')!, new File(['x'], name));
  await choose('one.txt');
  await userEvent.click(screen.getByRole('radio', { name: 'Only mine' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add 1 source' }));
  await choose('two.txt');
  await act(async () => finish({ errors: {} }));
  expect(screen.getByRole('group', { name: 'two.txt' })).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'one.txt' })).not.toBeInTheDocument();
  expect(screen.getByText('Added 1 source.')).toBeInTheDocument();
});

test('words read before are not previewed once someone says no, or is asked again', () => {
  const [chat, ...rest] = PROCESSES[0].sources;
  const answered = (answer: 'waiting' | 'refused'): ProcessRecord => ({
    ...PROCESSES[0],
    sources: [{ ...chat, consent: { type: 'people', people: [{ personId: 'raj-kumar', answer }] } }, ...rest],
  });
  const { unmount } = pageOf(answered('waiting'), 'mei-lin', { previewing: 's1' });
  expect(panel().getByText("The words aren't shown until everyone has agreed.")).toBeInTheDocument();
  unmount();
  pageOf(answered('refused'), 'mei-lin', { previewing: 's1' });
  expect(panel().getByText("This source isn't used, so there is nothing to preview.")).toBeInTheDocument();
});
