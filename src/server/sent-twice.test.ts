import { addCompany } from './company-actions';
import { createProcess } from './create-process';
import { createGroup } from './group-actions';
import { PEOPLE } from './sample-data';
import { addSources } from './source-actions';
import { changeData, getData } from './store';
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

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
};
/** Both arrive before either has finished. Gives back what each one answered, or where it went. */
const together = <T>(...sends: (() => Promise<T>)[]) =>
  Promise.all(sends.map((send) => send().catch((e: Error) => e.message)));

beforeEach(async () => {
  jar = new Map();
  vi.mocked(getViewer).mockResolvedValue(PEOPLE[0]);
  // The browser already has its own copy of the data.
  await changeData(() => {});
});

const process = (attempt: string) => () =>
  createProcess(
    { values: {} as never, errors: {} },
    form({ attempt, name: 'Leaver checklist', area: 'Hire to retire', level: 'open' }),
  );
const processes = async () => (await getData()).records.filter((r) => r.name === 'Leaver checklist');

test('one process form sent twice at once makes one process', async () => {
  expect(await together(process('a'), process('a'))).toEqual(Array(2).fill('to /p/leaver-checklist/sources'));
  expect(await processes()).toHaveLength(1);
});

test('two forms at once with the same name make one process, and the other is told', async () => {
  const [first, second] = await together(process('a'), process('b'));
  expect(first).toBe('to /p/leaver-checklist/sources');
  expect(second).toMatchObject({ errors: { name: expect.stringMatching(/^There is already a process called/) } });
  expect(await processes()).toHaveLength(1);
});

test('groups', async () => {
  const group = (attempt: string) => () =>
    createGroup({ values: { name: '', area: '' }, errors: {} }, form({ attempt, name: 'Leavers', area: 'Hire to retire' }));
  const [first, second, third] = await together(group('a'), group('a'), group('b'));
  expect(first).toMatch(/^to \/groups\/[0-9a-f-]{36}$/);
  expect(second).toBe(first);
  expect(third).toMatchObject({ errors: { name: expect.stringMatching(/already have a group/) } });
  expect((await getData()).groups.filter((g) => g.name === 'Leavers')).toHaveLength(1);
});

test('sources', async () => {
  const add = (attempt: string) => () =>
    addSources('onboarding', [{ name: 'a.txt', kind: 'chat', bytes: 5, whose: 'mine', people: [] }], attempt);
  expect(await together(add('a'), add('a'), add('b'))).toEqual([
    { errors: {} },
    { errors: {} },
    { errors: { 0: { field: 'file', text: expect.stringMatching(/already a source called a\.txt/) } } },
  ]);
  const { sources } = (await getData()).records.find((r) => r.id === 'onboarding')!;
  expect(sources.filter((s) => s.name === 'a.txt')).toHaveLength(1);
});

test('outside companies', async () => {
  const add = () =>
    addCompany({ values: { name: '', does: '' }, errors: {} }, form({ processId: 'onboarding', name: 'Clean Co', does: 'Cleans' }));
  const [first, second] = await together(add, add);
  expect(first).toMatchObject({ added: 'Clean Co' });
  expect(second).toMatchObject({ errors: { name: 'Clean Co is already on the list.' } });
});
