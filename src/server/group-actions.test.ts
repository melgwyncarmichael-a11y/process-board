import { roleFor } from './access';
import { chooseProcesses, createGroup, removeGroup, renameGroup } from './group-actions';
import { PEOPLE } from './sample-data';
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

const MINE = 'new-starters-sample';
const HIDDEN = 'people-cases-sample';
const start = { values: { name: '', area: '' }, errors: {} };
const as = (id: string) => vi.mocked(getViewer).mockResolvedValue(PEOPLE.find((p) => p.id === id)!);
const form = (fields: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) for (const v of [value].flat()) data.append(key, v);
  return data;
};
const groupOf = async (id: string) => (await getData()).records.find((r) => r.id === id)!.groupId;
const groupNamed = async (name: string) => (await getData()).groups.filter((g) => g.name === name);

beforeEach(() => {
  jar = new Map();
  as('mei-lin');
});

test('makes a group owned by whoever is signed in, with an ID that hides its name', async () => {
  const sent = form({ name: ' Year  end ', area: 'Record to report', attempt: 'a1', creatorId: 'daniel-ong' });
  await expect(createGroup(start, sent)).rejects.toThrow(/^to \/groups\/[0-9a-f-]{36}$/);
  await expect(createGroup(start, sent)).rejects.toThrow(/^to \/groups\/[0-9a-f-]{36}$/);
  const made = await groupNamed('Year end');
  expect(made).toHaveLength(1);
  expect(made[0]).toMatchObject({ area: 'Record to report', creatorId: 'mei-lin' });
});

test.each([
  [{ name: ' ', area: 'Hire to retire' }, { name: 'Enter a name, such as "New starters".' }],
  [{ name: 'x'.repeat(81), area: 'Hire to retire' }, { name: 'Use 80 characters or fewer.' }],
  [
    { name: 'NEW starters', area: 'Hire to retire' },
    { name: 'You already have a group called New starters. Choose another name.' },
  ],
  [
    { name: 'New\u2060 starters', area: 'Hire to retire' },
    { name: 'You already have a group called New starters. Choose another name.' },
  ],
  [{ name: 'Leavers', area: 'Made up' }, { area: 'Choose a process area.' }],
])('%o is explained', async (fields, errors) => {
  expect((await createGroup(start, form({ ...fields, attempt: 'a' }))).errors).toEqual(errors);
});

test('a name used by a hidden group is allowed, so nothing hints at it', async () => {
  await expect(
    createGroup(start, form({ name: 'People cases', area: 'Hire to retire', attempt: 'a' })),
  ).rejects.toThrow('to /groups/');
  expect(await groupNamed('People cases')).toHaveLength(2);
});

test('its creator can rename a group, and keep its name', async () => {
  const rename = (name: string) => renameGroup(start, form({ groupId: MINE, name }));
  await expect(rename('new Starters')).rejects.toThrow(`to /groups/${MINE}`);
  await expect(rename('Joiners')).rejects.toThrow(`to /groups/${MINE}`);
  expect(await groupNamed('Joiners')).toHaveLength(1);
  expect((await rename('')).errors.name).toBe('Enter a name, such as "New starters".');
});

test('nobody else can rename or remove it, whether or not they can see it', async () => {
  const before = await getData();
  for (const [who, id] of [
    ['raj-kumar', MINE],
    ['mei-lin', HIDDEN],
    ['mei-lin', 'nope'],
  ]) {
    as(who);
    await expect(renameGroup(start, form({ groupId: id, name: 'Mine now' }))).rejects.toThrow(/^to \/groups$/);
    await expect(removeGroup(form({ groupId: id }))).rejects.toThrow(/^to \/groups$/);
  }
  expect((await getData()).groups).toEqual(before.groups);
});

test('removing a group keeps every process, including ones its creator cannot open', async () => {
  await changeData((data) => {
    data.records.find((r) => r.id === 'disciplinary-cases')!.groupId = MINE;
  });
  const roles = async () => (await getData()).records.map((r) => PEOPLE.map((p) => roleFor(r, p)));
  const before = await roles();
  await expect(removeGroup(form({ groupId: MINE }))).rejects.toThrow(/^to \/groups$/);
  const { groups, records } = await getData();
  expect(groups.map((g) => g.id)).toEqual([HIDDEN]);
  expect(records.filter((r) => r.groupId === MINE)).toEqual([]);
  expect(records).toHaveLength(6);
  expect(await roles()).toEqual(before);
});

test('you can move only processes you own, in that area, that the form showed', async () => {
  await expect(
    chooseProcesses(
      form({
        groupId: MINE,
        shown: ['onboarding', 'recruitment', 'expense-claims', 'disciplinary-cases'],
        processes: ['recruitment', 'expense-claims', 'disciplinary-cases'],
      }),
    ),
  ).rejects.toThrow(`to /groups/${MINE}`);
  expect(await groupOf('onboarding')).toBeUndefined();
  expect(await groupOf('payroll-changes')).toBe(MINE); // not on the form, so left alone
  expect(await groupOf('recruitment')).toBeUndefined();
  expect(await groupOf('expense-claims')).toBeUndefined();
  expect(await groupOf('disciplinary-cases')).toBe(HIDDEN);
});

test('a process cannot be put in a group you cannot see', async () => {
  await expect(
    chooseProcesses(form({ groupId: HIDDEN, shown: 'onboarding', processes: 'onboarding' })),
  ).rejects.toThrow(/^to \/groups$/);
  expect(await groupOf('onboarding')).toBe(MINE);
});

test('taking out your last process from a group that is not yours leads to the library', async () => {
  await changeData((data) => {
    data.groups.push({ id: 'theirs', name: 'Theirs', area: 'Hire to retire', creatorId: 'daniel-ong' });
    data.records.find((r) => r.id === 'onboarding')!.groupId = 'theirs';
  });
  await expect(chooseProcesses(form({ groupId: 'theirs', shown: 'onboarding' }))).rejects.toThrow(/^to \/processes$/);
  expect(await groupOf('onboarding')).toBeUndefined();
});

describe('when two tabs change groups at the same moment', () => {
  const outcome = (sent: Promise<unknown>) => sent.catch((e: Error) => e.message);
  const made = async (name: string) => {
    const to = await outcome(createGroup(start, form({ name, area: 'Hire to retire', attempt: name })));
    return String(to).split('/').pop()!;
  };

  test('a group that is being removed is not renamed', async () => {
    const id = await made('Leavers');
    const [, renamed] = await Promise.all([
      outcome(removeGroup(form({ groupId: id }))),
      outcome(renameGroup(start, form({ groupId: id, name: 'Joiners' }))),
    ]);
    expect(renamed).toBe('to /groups');
  });

  test('a process is not left in a group that has gone', async () => {
    const id = await made('Leavers');
    await Promise.all([
      outcome(removeGroup(form({ groupId: id }))),
      outcome(chooseProcesses(form({ groupId: id, shown: 'onboarding', processes: 'onboarding' }))),
    ]);
    expect(await groupOf('onboarding')).toBe(MINE);
  });

  test('two groups do not get the same name', async () => {
    const ids = [await made('Leavers'), await made('Movers')];
    const sent = await Promise.all(ids.map((id) => outcome(renameGroup(start, form({ groupId: id, name: 'Joiners' })))));
    expect(await groupNamed('Joiners')).toHaveLength(1);
    expect(sent[1]).toMatchObject({ errors: { name: 'You already have a group called Joiners. Choose another name.' } });
  });
});
