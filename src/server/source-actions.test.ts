import { MAX_FILES, type NewSource, type SourceProblem } from '@/lib/sources';
import { summaryFor } from './access';
import { homeFor } from './home';
import { PEOPLE } from './sample-data';
import { addSources } from './source-actions';
import { statusOf } from './source-status';
import { getData } from './store';
import { getViewer } from './viewer';

let jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
}));
vi.mock('./viewer', () => ({ getViewer: vi.fn() }));

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const as = (id: string) => vi.mocked(getViewer).mockResolvedValue(person(id));
const record = async (id = 'onboarding') => (await getData()).records.find((r) => r.id === id)!;
const added = async () => (await record()).sources.slice(5);
const file = (rest: Partial<NewSource> = {}): NewSource => ({
  name: 'Laptops.zip',
  kind: 'chat',
  bytes: 3_200_000,
  whose: 'mine',
  people: [],
  ...rest,
});

beforeEach(() => {
  jar = new Map();
  as('mei-lin');
});

test('keeps only the name, type and size, and who added it', async () => {
  const sent = { ...file(), used: true, progress: 100, consent: 'given', addedBy: 'raj-kumar', text: 'secret' };
  expect(await addSources('onboarding', [sent as NewSource], 'a')).toEqual({ errors: {} });
  expect(await added()).toEqual([
    {
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: 'Laptops.zip',
      kind: 'chat',
      size: '3.2 MB',
      addedBy: 'mei-lin',
      consent: { type: 'people', people: [{ personId: 'mei-lin', answer: 'given' }] },
    },
  ]);
});

test('whose words are in it decides whether it waits', async () => {
  await addSources(
    'onboarding',
    [
      file({ name: '1.txt' }),
      file({ name: '2.txt', whose: 'colleagues', people: ['raj-kumar', 'raj-kumar', 'siti-rahman'] }),
      file({ name: '3.txt', whose: 'outside', people: ['raj-kumar'] }),
      file({ name: '4.txt', whose: 'nobody' }),
      { ...file({ name: 'Chat with IT', whose: 'mine' }), bytes: undefined, words: 212 },
    ],
    'a',
  );
  const sources = await added();
  expect(sources.map(statusOf)).toEqual(['ready', 'on_hold', 'on_hold', 'ready', 'ready']);
  expect(sources[1].consent).toMatchObject({
    people: [
      { personId: 'mei-lin', answer: 'given' },
      { personId: 'raj-kumar', answer: 'waiting' },
      { personId: 'siti-rahman', answer: 'waiting' },
    ],
  });
  expect(sources[2].consent).toEqual({ type: 'outside' });
  expect(sources[4].size).toBe('212 words');
  const { records } = await getData();
  expect(homeFor(person('raj-kumar'), records).tasks.map((t) => t.title)).toContain('Allow 2.txt to be used');
  expect(summaryFor(await record(), person('mei-lin'))).toMatchObject({ sources: { read: 4, ready: 3, onHold: 3 } });
});

test('good files are added, and each bad one says why', async () => {
  const { errors } = await addSources(
    'onboarding',
    [
      file(),
      file({ name: 'Payroll Q3.xlsb' }),
      file({ name: 'laptops.ZIP' }),
      file({ name: 'big.pdf', bytes: 64_000_000 }),
      file({ name: 'empty.pdf', bytes: 0 }),
      file({ name: 'who.pdf', whose: '' }),
      file({ name: 'hidden.pdf', whose: 'colleagues', people: ['priya-nair'] }),
      file({ name: 'me.pdf', whose: 'colleagues', people: ['mei-lin'] }),
    ],
    'a',
  );
  expect((await added()).map((s) => s.name)).toEqual(['Laptops.zip']);
  expect(Object.values(errors).map((e) => e.text)).toEqual([
    expect.stringContaining('Save it as .xlsx or .csv'),
    expect.stringContaining('already a source called Laptops.zip'),
    expect.stringContaining('too large (64 MB)'),
    expect.stringContaining('This file is empty'),
    'Say whose words are in it.',
    // Priya can't open Onboarding, so she can't be asked.
    'Choose colleagues from the list.',
    'Choose colleagues from the list.',
  ]);
  expect(Object.keys(errors)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
});

test.each<[string, unknown]>([
  ['null', null],
  ['text', 'x'],
  ['a made-up type', { ...file(), kind: 'toString' }],
  ['a made-up owner of the words', { ...file(), whose: 'everyone' }],
  ['a negative size', { ...file(), bytes: -1 }],
  ['a size that is text', { ...file(), bytes: '5' }],
  ['no size at all', { ...file(), bytes: undefined }],
  ['no words', { ...file(), bytes: undefined, words: 0 }],
  ['a name that is only spaces', { ...file(), bytes: undefined, words: 4, name: ' \u200b ' }],
  ['people as text', { ...file(), whose: 'colleagues', people: 'raj-kumar' }],
])('%s is refused without breaking the rest', async (_, bad) => {
  const { errors } = await addSources('onboarding', [bad as NewSource, file()], 'a');
  expect(Object.keys(errors)).toEqual(['0']);
  expect((errors[0] as SourceProblem).text).toBeTruthy();
  expect(await added()).toHaveLength(1);
});

test('at most 20 at a time', async () => {
  const many = Array.from({ length: MAX_FILES + 1 }, (_, i) => file({ name: `${i}.txt` }));
  const { errors } = await addSources('onboarding', many, 'a');
  expect(errors[MAX_FILES].text).toBe('You can add 20 files at a time. Add these first, then the rest.');
  expect(await added()).toHaveLength(MAX_FILES);
});

test('sending the same thing twice adds it once, with the same answer', async () => {
  const items = [file(), file({ name: 'x.exe' })];
  const first = await addSources('onboarding', items, 'a');
  expect(await addSources('onboarding', items, 'a')).toEqual(first);
  expect(await added()).toHaveLength(1);
});

test.each(['raj-kumar', 'daniel-ong', 'ben-carter', 'priya-nair'])('%s cannot add sources', async (id) => {
  as(id);
  await expect(addSources('onboarding', [file()], 'a')).rejects.toThrow('to /p/onboarding');
  expect(await added()).toHaveLength(0);
  expect(jar.size).toBe(0);
});

test('a contributor can, and a made-up process goes to the library', async () => {
  as('farah-aziz');
  await addSources('onboarding', [file()], 'a');
  expect((await added())[0].addedBy).toBe('farah-aziz');
  await expect(addSources('made-up', [file()], 'a')).rejects.toThrow('to /p/made-up');
  await expect(addSources('onboarding', 'x' as never, 'b')).rejects.toThrow('to /p/onboarding');
});
