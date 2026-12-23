import { type SaveState, type SavingsView, savingsFor } from '@/lib/savings';
import { roleFor } from './access';
import { api } from './api';
import { goBack } from './go-back';
import { homeFor } from './home';
import { PEOPLE, PROCESSES } from './sample-data';
import { savingsView } from './savings';
import { saveSavings } from './savings-actions';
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

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const as = (id: string) => vi.mocked(getViewer).mockResolvedValue(person(id));
const record = async (id = 'onboarding') => (await getData()).records.find((r) => r.id === id)!;
type Open = Extract<SavingsView, { canSee: true }>;
const view = async (who = 'mei-lin', id?: string) => savingsView(await record(id), person(who)) as Open;
const numbers = async (stepId: string, id?: string) => (await view('mei-lin', id)).steps.find((s) => s.id === stepId)!.saved;

const none: SaveState = { errors: {}, problems: [], revs: {}, values: {} };
const save = (fields: Record<string, string>, processId = 'onboarding') => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ processId, ...fields })) form.append(key, value);
  return saveSavings(none, form).catch((e: Error) => e.message) as Promise<SaveState>;
};
const step = (id: string, rev: string, today: string[], whatIf: string[] = [], rest: Record<string, string> = {}) => {
  const fields = ['minutes', 'wrongIn100', 'minutesToFix', 'fees'];
  const at = (name: string) => `step:${id}:${name}`;
  return {
    [at('rev')]: rev,
    ...Object.fromEntries(fields.map((f, i) => [at(`today:${f}`), today[i] ?? ''])),
    ...Object.fromEntries(fields.map((f, i) => [at(`whatIf:${f}`), whatIf[i] ?? ''])),
    ...Object.fromEntries(Object.entries(rest).map(([k, v]) => [at(k), v])),
  };
};
const processFields = (rev: string, [times, hour, setup, month]: string[]) => ({
  'process:rev': rev, 'process:timesAMonth': times, 'process:hourlyCost': hour, 'process:setupCost': setup, 'process:monthlyCost': month,
});

beforeEach(() => {
  jar = new Map();
  as('mei-lin');
});

test('everyone, on every process: people working on it see the numbers, a viewer sees nothing, others get no answer', () => {
  for (const r of PROCESSES) {
    for (const p of PEOPLE) {
      const role = roleFor(r, p);
      const seen = savingsView(r, p);
      if (!role) expect(seen).toBeNull();
      else if (role === 'viewer') expect(seen).toEqual({ canSee: false });
      else expect(seen).toMatchObject({ canSee: true, canSave: ['owner', 'contributor'].includes(role) });
    }
  }
});

test('the sample: Onboarding has all but one step, Recruitment has none', async () => {
  const seen = await view();
  expect(seen.steps.filter((s) => !s.saved).map((s) => s.name)).toEqual(['Plan first week']);
  expect(new Set(seen.steps.flatMap((s) => (s.saved ? [s.saved.how] : [])))).toEqual(new Set(['measured', 'guess']));
  const { saved } = savingsFor(seen.process!, seen.steps.flatMap((s) => (s.saved ? [{ stepId: s.id, ...s.saved }] : [])));
  expect(saved.cost).toBeCloseTo(170.625, 3);
  expect(seen.steps.find((s) => s.id === 'deliver-laptop')).toMatchObject({ who: 'TechSupply', outside: true });
  expect(await view('arjun-rao', 'recruitment')).toMatchObject({ draft: 2, process: null, setAside: 0 });
});

test('the owner saves a step and the process together', async () => {
  const before = await view();
  const result = await save({
    ...step('plan-first-week', '', ['60', '0', '0', '0'], ['30'], { times: '1,000', how: 'measured' }),
    ...processFields(before.process!.rev, ['30', '50', '0', '0']),
  });
  expect(result).toMatchObject({ errors: {}, problems: [], saved: expect.any(String) });
  expect(await numbers('plan-first-week')).toMatchObject({
    times: 1000, how: 'measured', by: 'Mei Lin', at: '18 Dec',
    today: { minutes: 60, wrongIn100: 0, minutesToFix: 0, fees: 0 }, whatIf: { minutes: 30 },
  });
  expect((await view()).process).toMatchObject({ timesAMonth: 30, hourlyCost: 50 });
});

test('a contributor can save. Nobody else can, and nothing changes', async () => {
  const fields = step('plan-first-week', '', ['60', '0', '0', '0']);
  for (const who of ['raj-kumar', 'daniel-ong', 'ben-carter', 'priya-nair']) {
    as(who);
    expect(await save(fields)).toBe('to /p/onboarding/savings');
  }
  expect(await save(fields, 'made/up')).toBe('to /p/made%2Fup/savings');
  as('mei-lin');
  expect(await numbers('plan-first-week')).toBeNull();
  as('farah-aziz');
  await save(fields);
  expect(await numbers('plan-first-week')).toMatchObject({ by: 'Farah Aziz', how: 'guess' });
});

test('wrong numbers are named by their field, and nothing at all is saved', async () => {
  const { process } = await view();
  const result = await save({
    ...step('plan-first-week', '', ['', '101', '-1', '1e9'], ['x'], { times: '-2' }),
    ...processFields(process!.rev, ['99', '1', '1', '1']),
  });
  expect(Object.keys(result.errors).sort()).toEqual([
    'step:plan-first-week:times', 'step:plan-first-week:today:fees', 'step:plan-first-week:today:minutes',
    'step:plan-first-week:today:minutesToFix', 'step:plan-first-week:today:wrongIn100', 'step:plan-first-week:whatIf:minutes',
  ]);
  expect(result.values['step:plan-first-week:whatIf:minutes']).toBe('x');
  expect(result.saved).toBeUndefined();
  expect((await view()).process!.timesAMonth).toBe(25);
});

test('a step left empty is left out, never counted as 0. Emptying one takes its numbers away', async () => {
  expect(await save(step('plan-first-week', '', []))).toMatchObject({ errors: {}, problems: [] });
  expect(await numbers('plan-first-week')).toBeNull();
  const { rev } = (await numbers('email-salary'))!;
  await save(step('email-salary', rev, []));
  expect(await numbers('email-salary')).toBeNull();
  const { process } = await view();
  expect((await save(processFields(process!.rev, ['', '', '', '']))).errors).toHaveProperty(['process:timesAMonth']);
});

test('two people at once: the second is told, keeps their numbers, and can still replace', async () => {
  const { rev } = (await numbers('email-salary'))!;
  as('farah-aziz');
  await save(step('email-salary', rev, ['20', '16', '25', '0']));
  as('mei-lin');
  const mine = { ...step('email-salary', rev, ['14', '16', '25', '0']), ...step('plan-first-week', '', ['60', '0', '0', '0']) };
  const refused = await save(mine);
  expect(refused.problems).toEqual([
    'Farah Aziz changed the numbers for “Email salary file to payroll” while you were working. Nothing of yours is saved yet. Undo your changes to see theirs, or save again to replace them.',
  ]);
  expect((await numbers('email-salary'))!.today.minutes).toBe(20);
  expect(await numbers('plan-first-week')).toBeNull();
  await save({ ...mine, 'step:email-salary:rev': refused.revs['step:email-salary'] });
  expect((await numbers('email-salary'))!.today.minutes).toBe(14);
});

test('the same save twice is one change, and a removed and remade step is still a change', async () => {
  const { rev } = (await numbers('email-salary'))!;
  const fields = step('email-salary', rev, ['14', '16', '25', '0']);
  await save(fields);
  const { activity } = await getData();
  const lines = activity.length;
  expect(await save(fields)).toMatchObject({ problems: [], saved: expect.any(String) });
  expect((await getData()).activity).toHaveLength(lines);
  await save(step('email-salary', (await numbers('email-salary'))!.rev, []));
  await save(step('email-salary', '', ['9', '0', '0', '0']));
  expect((await save(fields)).problems).toHaveLength(1);
});

test('a what-if that changes nothing is not kept', async () => {
  const { rev } = (await numbers('email-salary'))!;
  await save(step('email-salary', rev, ['15', '16', '25', '0'], ['15', '', '25.00']));
  expect((await numbers('email-salary'))!.whatIf).toBeUndefined();
});

test('a made-up step is ignored, and one that has left the map can still be saved', async () => {
  await save(step('made-up', '', ['1', '0', '0', '0']));
  await save(step('__proto__', '', ['1', '0', '0', '0']));
  expect(await view()).toEqual(savingsView(PROCESSES.find((p) => p.id === 'onboarding')!, person('mei-lin')));

  as('arjun-rao');
  await save(step('check-shortlist', '', ['30', '0', '0', '0']), 'recruitment');
  expect(await numbers('check-shortlist', 'recruitment')).not.toBeNull();
  const back = async (from: string) => {
    const form = new FormData();
    form.append('processId', 'recruitment');
    form.append('from', from);
    await goBack(form).catch(() => {});
  };
  await back('2');
  // Draft 1 didn't have the step.
  const without = (await view('arjun-rao', 'recruitment'));
  expect(without.steps.map((s) => s.id)).not.toContain('check-shortlist');
  expect(without.setAside).toBe(1);
  const { rev } = (await record('recruitment')).savings!.steps['check-shortlist'];
  await save(step('check-shortlist', rev, ['45', '0', '0', '0']), 'recruitment');
  await back('3');
  expect((await numbers('check-shortlist', 'recruitment'))!.today.minutes).toBe(45);
  expect((await view('arjun-rao', 'recruitment')).setAside).toBe(0);
});

test('the activity says so without figures, and only to people working on the process', async () => {
  const { updatedAt } = await record();
  await changeData(({ records }) => {
    records.find((r) => r.id === 'onboarding')!.viewersSeeEvidence = true;
  });
  await save(step('plan-first-week', '', ['60', '0', '0', '0']));
  const { records, activity } = await getData();
  const seen = (who: string) => homeFor(person(who), records, undefined, activity).activity.map((a) => a.text);
  expect(seen('raj-kumar')[0]).toBe('changed the savings numbers of Onboarding');
  expect(seen('ben-carter').join()).not.toContain('savings');
  // A viewer sees this date in the library.
  expect((await record()).updatedAt).toBe(updatedAt);
});

test('no draft: no steps, but the process numbers can be put in', async () => {
  const id = PROCESSES.find((p) => !p.draft && p.members.some((m) => m.role === 'owner'))!.id;
  const owner = PROCESSES.find((p) => p.id === id)!.members.find((m) => m.role === 'owner')!.personId;
  expect(await view(owner, id)).toMatchObject({ draft: null, steps: [], process: null });
});

test('the page asks for it by process', async () => {
  as('ben-carter');
  expect(await api.getSavings('onboarding')).toEqual({ canSee: false });
  expect(await api.getSavings('made-up')).toBeNull();
});
