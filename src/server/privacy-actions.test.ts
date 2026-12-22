import { roleFor } from './access';
import { homeFor } from './home';
import { hideFromAi, showToAi } from './privacy-actions';
import { PEOPLE, PROCESSES } from './sample-data';
import { answerConsent, recordPermission } from './source-actions';
import { statusOf } from './source-status';
import { sourcesFor } from './sources';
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
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ processId: 'onboarding', sourceId: 's1', ...fields })) data.append(key, value);
  return data;
};
const start = { values: { reason: '' }, errors: {} };
const record = async (id = 'onboarding') => (await getData()).records.find((r) => r.id === id)!;
const source = async (id = 's1', process = 'onboarding') => (await record(process)).sources.find((s) => s.id === id)!;
const status = async (id = 's1', process = 'onboarding') => statusOf(await source(id, process));
const show = (what: string, more = {}) =>
  expect(showToAi(start, form({ what, reason: 'We need them', ...more }))).rejects.toThrow('/sources');
const hide = (what: string, more = {}) => expect(hideFromAi(form({ what, ...more }))).rejects.toThrow('/sources');
/** What someone's open page says is visible. */
const seen = async (id = 's1', process = 'onboarding') => ((await source(id, process)).visible ?? []).map((v) => v.id).join(' ');
const answer = async (value: string, visible?: string) =>
  expect(answerConsent(form({ answer: value, visible: visible ?? (await seen()) }))).rejects.toThrow('/sources');
const activity = async (id: string) => {
  const { records, activity: log } = await getData();
  return homeFor(person(id), records, undefined, log).activity.map((a) => `${a.actor} ${a.text}: ${a.comment}`);
};

beforeEach(() => {
  jar = new Map();
  as('mei-lin');
});

test('Raj is asked again, sees why, and his first yes counts once it is hidden again', async () => {
  await show('contact');
  expect(await status()).toBe('on_hold');
  const { records } = await getData();
  expect(homeFor(person('raj-kumar'), records).tasks.map((t) => t.title)).toEqual(
    expect.arrayContaining(['Allow HR–IT onboarding chat to be used', 'Allow the IT ticket export to be used']),
  );
  // Mei chose it, so she isn't asked.
  expect(homeFor(person('mei-lin'), records).tasks.map((t) => t.title)).not.toContain('Allow HR–IT onboarding chat to be used');
  expect(sourcesFor(await record(), person('raj-kumar'))!.asked[0]).toMatchObject({
    answer: 'waiting',
    before: true,
    shows: [{ label: 'phone numbers and email addresses', by: 'Mei Lin', reason: 'We need them' }],
    hidden: 'names of new joiners and outside people; salary, ID and bank details',
  });

  await hide('contact');
  expect(await status()).toBe('read');
  await show('contact');
  as('raj-kumar');
  await answer('given');
  expect(await status()).toBe('read');
});

test('a yes given for one reason is not reused for another', async () => {
  await show('contact');
  as('raj-kumar');
  await answer('given');
  as('mei-lin');
  await hide('contact');
  await show('contact', { reason: 'Something else' });
  expect(await status()).toBe('on_hold');
});

test('two turned off, one hidden again', async () => {
  await show('contact');
  as('raj-kumar');
  await answer('given');
  as('mei-lin');
  await show('pay');
  expect(await status()).toBe('on_hold');
  await hide('contact');
  expect(await status()).toBe('on_hold');
  await show('contact');
  await hide('pay');
  // Contact is visible again, for a yes that was given before it was hidden.
  expect(await status()).toBe('on_hold');
  await hide('contact');
  expect(await status()).toBe('read');
});

test('a yes from a page opened before the change does not count, but a no always does', async () => {
  const old = await seen();
  await show('contact');
  as('raj-kumar');
  await expect(answerConsent(form({ answer: 'given', visible: old }))).rejects.toThrow('to /p/onboarding/sources?changed=1');
  expect(await status()).toBe('on_hold');
  await expect(answerConsent(form({ answer: 'given' }))).rejects.toThrow('?changed=1');
  expect(await status()).toBe('on_hold');
  await answer('refused', old);
  expect(await status()).toBe('refused');
  as('mei-lin');
  await hide('contact');
  await show('names');
  expect(await status()).toBe('refused');
});

test('permission from outside must be asked for again', async () => {
  const there = { processId: 'payroll-changes', sourceId: 's3' };
  const note = async (text: string) =>
    expect(
      recordPermission({ values: { note: '' }, errors: {} }, form({ ...there, note: text, visible: await seen('s3', 'payroll-changes') })),
    ).rejects.toThrow('/sources');
  await note('By email');
  expect(await status('s3', 'payroll-changes')).toBe('ready');
  await show('pay', there);
  expect(await status('s3', 'payroll-changes')).toBe('on_hold');
  const row = sourcesFor(await record('payroll-changes'), person('mei-lin'))!.rows![2];
  expect(row).toMatchObject({ consent: 'Waiting: ask them again', canRecordPermission: true });
  // A page opened before the change.
  const old = await recordPermission({ values: { note: '' }, errors: {} }, form({ ...there, note: 'By phone', visible: '' }));
  expect(old.errors.note).toBe('What the AI can see has changed. Ask them again, then write down how they agreed.');
  await note('By phone');
  expect(await status('s3', 'payroll-changes')).toBe('ready');
});

test('a reason is needed', async () => {
  for (const reason of ['', '  ', '\u200b']) {
    const { errors } = await showToAi(start, form({ what: 'pay', reason }));
    expect(errors.reason).toBe('Say why, such as "The amounts decide which approval is needed".');
  }
  expect((await showToAi(start, form({ what: 'pay', reason: 'x'.repeat(201) }))).errors.reason).toBe('Use 200 characters or fewer.');
  expect(jar.size).toBe(0);
});

test('it is logged once, for people who can see sources', async () => {
  await show('contact');
  await show('contact', { reason: 'Again' });
  expect((await source()).visible).toHaveLength(1);
  const line = 'Mei Lin let the AI see phone numbers and email addresses in “HR–IT onboarding chat”: We need them';
  expect((await activity('raj-kumar'))[0]).toBe(line);
  expect((await activity('mei-lin')).filter((a) => a.includes('let the AI see'))).toHaveLength(1);
  expect((await activity('ben-carter')).join()).not.toMatch(/let the AI see|We need them/);
  await hide('contact');
  await hide('contact');
  const lines = (await activity('mei-lin')).filter((a) => a.includes('from the AI'));
  expect(lines).toEqual(['Mei Lin hid phone numbers and email addresses from the AI again in “HR–IT onboarding chat”: undefined']);
});

test('only the owner, or the contributor who added it, on every process', async () => {
  for (const p of PROCESSES) {
    for (const who of PEOPLE) {
      const role = roleFor(p, who);
      const allowed = role === 'owner' || (role === 'contributor' && p.sources[0].addedBy === who.id);
      jar = new Map();
      as(who.id);
      await show('pay', { processId: p.id });
      expect(Boolean((await source('s1', p.id)).visible?.length), `${who.id} on ${p.id}`).toBe(allowed);
      as(p.members.find((m) => m.role === 'owner')!.personId);
      await show('pay', { processId: p.id });
      as(who.id);
      await hide('pay', { processId: p.id });
      expect((await source('s1', p.id)).visible, `${who.id} on ${p.id}`).toHaveLength(allowed ? 0 : 1);
    }
  }
});

test.each([
  [{ what: 'everything' }],
  [{ what: 'constructor' }],
  [{ what: 'pay', sourceId: 'made-up' }],
  [{ what: 'pay', processId: 'made-up' }],
])('%o changes nothing', async (fields) => {
  await expect(showToAi(start, form({ reason: 'x', ...fields }))).rejects.toThrow('/sources');
  await expect(hideFromAi(form(fields))).rejects.toThrow('/sources');
  expect(jar.size).toBe(0);
});
