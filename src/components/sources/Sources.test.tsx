import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SourcesView as View } from '@/lib/sources';
import { PEOPLE, PROCESSES } from '@/server/sample-data';
import { addSources } from '@/server/source-actions';
import { sourcesFor } from '@/server/sources';
import { AddSources } from './AddSources';
import { SourceTable } from './SourceTable';

vi.mock('@/server/source-actions', () => ({ addSources: vi.fn() }));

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

test('someone who can only look gets no links', () => {
  render(<SourceTable processId="onboarding" rows={seenBy('daniel-ong').rows!} />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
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
  expect(group('b.pdf').getByRole('radio', { name: 'Only mine' })).toHaveFocus();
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
  expect(await screen.findByText("Nothing was added. Check your connection, then try again.")).toBeInTheDocument();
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

