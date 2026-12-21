import { api } from './api';
import { GROUPS, PEOPLE, PROCESSES, type ProcessRecord } from './sample-data';
import { MAX_STORES, STORE_COOKIE, changeData, getData } from './store';

// Each browser is a jar of cookies.
let jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string, options: object) => {
      jar.set(name, value);
      setOptions = options;
    },
  }),
}));
let setOptions = {};

const record = (id: string): ProcessRecord => ({ ...PROCESSES[2], id, name: `Process ${id}`, accessRequests: [] });
const addRecord = (r: ProcessRecord, attempt: string) =>
  changeData((data) => {
    data.records.push(r);
    data.attempts.set(attempt, r.id);
  });
const findAttempt = async (attempt: string) => (await getData()).attempts.get(attempt);
const ids = async () => (await getData()).records.map((p) => p.id);

beforeEach(() => {
  jar = new Map([['demo_person', 'mei-lin']]);
});

test('a new process shows only in the browser that added it', async () => {
  const before = structuredClone(PROCESSES);
  const first = jar;
  await addRecord(record('one'), 'attempt-1');
  expect(await ids()).toContain('one');
  expect(setOptions).toMatchObject({ httpOnly: true, sameSite: 'lax' });

  jar = new Map();
  expect(await ids()).toEqual(PROCESSES.map((p) => p.id));
  await addRecord(record('two'), 'attempt-2');
  expect(await ids()).not.toContain('one');

  jar = first;
  expect(await ids()).not.toContain('two');
  expect(PROCESSES).toEqual(before);
});

test('changing a stored process leaves the sample data alone', async () => {
  await addRecord(record('one'), 'a');
  const onboarding = (await getData()).records.find((p) => p.id === 'onboarding')!;
  onboarding.members.pop();
  expect(PROCESSES[0].members).not.toHaveLength(onboarding.members.length);
});

test.each(['', 'made-up', '__proto__', crypto.randomUUID()])('an unknown store "%s" is never taken over', async (id) => {
  jar.set(STORE_COOKIE, id);
  expect(await ids()).toEqual(PROCESSES.map((p) => p.id));
  await addRecord(record('one'), 'a');
  expect(jar.get(STORE_COOKIE)).not.toBe(id);
  expect(jar.get(STORE_COOKIE)).toMatch(/^[0-9a-f-]{36}$/);
});

test('keeps a limited number of stores, dropping the oldest', async () => {
  const oldest = jar;
  await addRecord(record('old'), 'a');
  for (let i = 0; i < MAX_STORES; i++) {
    jar = new Map();
    await addRecord(record('new'), 'a');
  }
  expect(await ids()).toContain('new');
  jar = oldest;
  expect(await ids()).not.toContain('old');
});

test('remembers which form made which process, per browser', async () => {
  await addRecord(record('one'), 'attempt-1');
  expect(await findAttempt('attempt-1')).toBe('one');
  expect(await findAttempt('attempt-2')).toBeUndefined();
  jar = new Map();
  expect(await findAttempt('attempt-1')).toBeUndefined();
});

test('every page sees the new process', async () => {
  await addRecord({ ...record('laptops'), name: 'Laptop repairs', members: [{ personId: PEOPLE[0].id, role: 'owner' }] }, 'a');
  expect(await api.getProcess('laptops')).toMatchObject({ access: 'granted', role: 'owner' });
  expect((await api.getHome()).yours.map((p) => p.name)).toContain('Laptop repairs');
  expect((await api.getLibrary({})).rows.map((p) => p.name)).toContain('Laptop repairs');
  expect((await api.getAreas()).rows.map((p) => p.name)).toContain('Laptop repairs');
  expect((await api.search('laptop rep')).processes.map((p) => p.name)).toEqual(['Laptop repairs']);
});

test('a new group shows only in the browser that made it', async () => {
  await changeData((data) => data.groups.push({ id: 'g', name: 'Leavers', area: 'Hire to retire', creatorId: 'mei-lin' }));
  expect((await api.getGroups()).map((g) => g.name)).toEqual(['Leavers', 'New starters']);
  expect(await api.getGroup('g')).toMatchObject({ name: 'Leavers', rows: [], tasks: [] });
  jar = new Map();
  expect(await api.getGroup('g')).toBeNull();
  expect(GROUPS.map((g) => g.name)).not.toContain('Leavers');
});
