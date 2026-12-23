import { changesBetween } from '@/lib/changes';
import { roleFor } from './access';
import { draftFor } from './draft';
import { keepDraft, retryDraft, startDraft } from './draft-actions';
import { draftingFor, settle } from './drafting';
import { goBack } from './go-back';
import { homeFor } from './home';
import { answerCompany, changeAnswer, saveUnsent, sendAnswer } from './question-actions';
import { questionsFor } from './questions';
import { PEOPLE, PROCESSES } from './sample-data';
import { sourcesFor } from './sources';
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

const START = Date.parse('2026-12-23T10:00:00+08:00');
const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const as = (id: string) => vi.mocked(getViewer).mockResolvedValue(person(id));
const run = (action: (f: FormData) => Promise<unknown>, fields: Record<string, string>, processId = 'recruitment') => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ processId, ...fields })) data.append(key, value);
  return action(data).catch((e: Error) => e.message);
};
const none = { values: { text: '' }, errors: {} };
const send = (questionId: string, text = 'An answer') => run((f) => sendAnswer(none, f), { questionId, text });
const start = (from = 2, fields = {}) => run(startDraft, { from: `${from}`, ...fields });
const record = async (id = 'recruitment') => (await getData()).records.find((r) => r.id === id)!;
const job = async (id?: string) => (await record(id)).drafting;
const making = async (who = 'arjun-rao', id?: string) => draftingFor(await record(id), person(who));
const wait = (ms: number) => vi.advanceTimersByTime(ms);
const finish = () => wait(60_000);
const view = async (who = 'arjun-rao', id?: string) => {
  const v = draftFor(await record(id), person(who));
  if (!v?.canSee || !v.draft) throw new Error('no draft');
  return v;
};
const all = async () => JSON.stringify((await getData()).records);

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  jar = new Map();
  as('arjun-rao');
});
afterEach(() => vi.useRealTimers());

test('nothing to start until there is a new answer, and only the owner is offered it', async () => {
  expect(await making()).toBeNull();
  await start();
  expect(await job()).toBeUndefined();
  await send('q3');
  expect(await making()).toEqual({
    state: 'can_start', makes: 3, answers: 1, open: 3, canFail: true,
    reads: expect.arrayContaining(['Hiring guide', 'Careers page']),
    leftOut: [{ name: 'HR–IT chat', why: 'on_hold' }],
  });
  for (const { id } of PEOPLE.filter((p) => p.id !== 'arjun-rao')) expect(await making(id), id).toBeNull();
});

test('every question answered: draft 3 has the outside company, and nothing is left open', async () => {
  await send('q3', 'Talent searches further.');
  expect(await run(answerCompany, { questionId: 'q4', answer: 'yes' })).toBe('to /p/recruitment/draft#questions');
  as('mei-lin');
  await send('q1');
  await send('q2');
  as('arjun-rao');
  expect(await start()).toBe('to /p/recruitment/draft#making');
  expect((await record()).draft!.number).toBe(2);
  finish();
  const v = await view();
  expect(v).toMatchObject({ draft: { number: 3 }, previous: { number: 2 }, copyOf: null, drafting: null });
  expect(v.questions).toMatchObject({ open: [], paused: 0 });
  expect(changesBetween(v.previous!, v.draft).map((c) => c.before + c.name + c.after)).toEqual([
    'Added Send the test score, done by TalentCheck, an outside company.',
  ]);
  expect(v.draft.steps.map((s) => s.name).slice(5, 8)).toEqual(['Book interviews', 'Send the test score', 'Interview and score']);
  expect(v.draft.steps[6]).toMatchObject({
    confidence: { level: 'low', why: "It rests on one email, which doesn't say when the test is booked. Ask Farah Aziz to check it." },
    evidence: [{ state: 'shown', source: 'Interview booking emails', at: '19 Nov' }],
  });
  const { records, activity } = await getData();
  const log = (who: string) => homeFor(person(who), records, undefined, activity).activity.map((a) => `${a.actor} ${a.text}`);
  expect(log('mei-lin')[0]).toBe('The AI drafted Recruitment draft 3 from 9 sources');
  expect(log('ben-carter').join()).not.toContain('draft 3');
  // Used, so they can't be changed.
  expect(v.questions.answered.every((a) => a.draft === 2 && !a.canChange)).toBe(true);
  await run(changeAnswer, { questionId: 'q3' });
  expect((await record()).questions!.find((q) => q.id === 'q3')!.answer).toBeDefined();
  // Nothing new, so no draft 4 yet.
  expect(v.drafting).toBeNull();
});

test('"No" about the company adds no step', async () => {
  await run(answerCompany, { questionId: 'q4', answer: 'no' });
  await start();
  finish();
  const v = await view();
  expect(v.draft.number).toBe(3);
  expect(changesBetween(v.previous!, v.draft)).toEqual([]);
});

test('says which source it is reading, then that it draws', async () => {
  await send('q3');
  await start();
  expect(await making()).toEqual({ state: 'working', makes: 3, percent: 0, reading: { name: 'Hiring guide', at: 1, of: 9 } });
  wait(3 * 1200);
  expect(await making('farah-aziz')).toMatchObject({ percent: 26, reading: { name: 'Shortlisting chat', at: 4, of: 9 } });
  wait(6 * 1200);
  expect(await making()).toMatchObject({ state: 'working', reading: null });
  wait(3000);
  expect(await making()).toBeNull();
});

test('pressed twice, or from an old page, makes one draft', async () => {
  await send('q3');
  await Promise.all([start(), start()]);
  const first = (await job())!.id;
  wait(2000);
  await start();
  expect((await job())!.id).toBe(first);
  finish();
  await start();
  expect(await job()).toBeUndefined();
  expect((await record()).draft!.number).toBe(3);
  const data = await getData();
  settle(data);
  settle(data);
  expect((await record()).earlierDrafts!.map((d) => d.number)).toEqual([1, 2]);
});

test('what people type and send meanwhile is kept, for the draft after', async () => {
  as('mei-lin');
  await run(saveUnsent, { questionId: 'q1', text: 'Half an answer' });
  as('arjun-rao');
  await send('q3');
  await start();
  wait(2000);
  as('mei-lin');
  await send('q2', 'HR operations');
  await run(changeAnswer, { questionId: 'q2' });
  await send('q2', 'The manager');
  // In use now, so it can't be changed.
  as('arjun-rao');
  await run(changeAnswer, { questionId: 'q3' });
  expect(questionsFor(await record(), person('arjun-rao'))!.answered.find((a) => a.id === 'q3')!.canChange).toBe(false);
  finish();
  const v = await view('mei-lin');
  expect(v.draft.number).toBe(3);
  expect(v.questions.open.find((q) => q.id === 'q1')!.unsent!.text).toBe('Half an answer');
  expect(v.questions.answered.map((a) => [a.id, a.draft, a.canChange])).toEqual([['q2', 3, true], ['q3', 2, false]]);
  expect(await making()).toMatchObject({ state: 'can_start', makes: 4, answers: 1 });
});

test('a source someone withdraws, or removes, while the AI works is not used', async () => {
  await send('q3');
  await start();
  await changeData(({ records }) => {
    const r = records.find((x) => x.id === 'recruitment')!;
    r.sources = r.sources.filter((s) => s.id !== 's1');
    const chat = r.sources.find((s) => s.id === 's4')!;
    if (chat.consent.type === 'people') chat.consent.people[0].answer = 'refused';
  });
  expect(await making()).toMatchObject({ reading: { name: undefined, at: 1 } });
  finish();
  const { draft } = await record();
  expect(draft!.readBy).toEqual(['s2', 's3', 's5', 's6', 's7', 's8', 's9']);
  expect(JSON.stringify(await view())).not.toMatch(/too junior|looks strong|HR sends the offer/);
  expect((await getData()).activity[0].text).toBe('drafted Recruitment draft 3 from 7 sources');
});

test('a draft that fails changes nothing, and can be tried again or let go', async () => {
  await send('q3');
  const before = await all();
  await start(2, { fail: '1' });
  expect(await making()).toMatchObject({ state: 'working' });
  finish();
  const id = (await job())!.id;
  expect(await making()).toEqual({ state: 'failed', makes: 3, job: id });
  expect(await making('mei-lin')).toEqual({ state: 'failed', makes: 3 });
  expect(await making('ben-carter')).toBeNull();
  // Not from an old page, and not by anyone else.
  await run(keepDraft, { job: 'x' });
  as('mei-lin');
  await run(keepDraft, { job: id });
  await run(retryDraft, { job: id });
  expect((await job())!.id).toBe(id);
  as('arjun-rao');
  await run(keepDraft, { job: id });
  expect(await all()).toBe(before);

  await start(2, { fail: '1' });
  finish();
  await send('q1', 'Answered after it failed');
  await run(retryDraft, { job: (await job())!.id });
  expect(await making()).toMatchObject({ state: 'working', makes: 3 });
  finish();
  expect((await view()).questions.answered.map((a) => [a.id, a.draft]).sort()).toEqual([['q1', 2], ['q3', 2]]);
  expect((await record()).draft!.number).toBe(3);
});

test('retrying while it still works does nothing', async () => {
  await send('q3');
  await start(2, { fail: '1' });
  const { id } = (await job())!;
  await run(retryDraft, { job: id });
  await run(keepDraft, { job: id });
  expect((await job())!.id).toBe(id);
});

test('making it fail is only for development', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  await send('q3');
  expect(await making()).toMatchObject({ canFail: false });
  await start(2, { fail: '1' });
  finish();
  expect((await record()).draft!.number).toBe(3);
  vi.unstubAllEnvs();
});

test('no going back while the AI works, but a failed draft is no obstacle', async () => {
  await send('q3');
  await start(2, { fail: '1' });
  expect((await view()).goBack).toEqual({ state: 'being_made', to: 1, makes: 3 });
  await run(goBack, { from: '2' });
  expect((await record()).draft!.number).toBe(2);
  finish();
  await run(goBack, { from: '2' });
  expect((await record()).draft).toMatchObject({ number: 3, copyOf: { number: 1 } });
  expect(await job()).toBeUndefined();
});

test('a draft made from a copy is not called a copy', async () => {
  await send('q1');
  await run(goBack, { from: '2' });
  await start(3);
  finish();
  expect(await view()).toMatchObject({ draft: { number: 4 }, copyOf: null });
});

test('Payroll changes: from sources to draft 1, then draft 2', async () => {
  const go = (action: (f: FormData) => Promise<unknown>, fields: Record<string, string>) => run(action, fields, 'payroll-changes');
  as('mei-lin');
  expect(await making('mei-lin', 'payroll-changes')).toEqual({
    state: 'can_start', makes: 1, reads: ['Payroll calendar'], answers: 0, open: 0, canFail: true,
    leftOut: [
      { name: 'Month-end voice note', why: 'transcribing' },
      { name: 'Emails from the payroll provider', why: 'on_hold' },
    ],
  });
  await go(startDraft, { from: '0' });
  expect(draftFor(await record('payroll-changes'), person('mei-lin'))).toMatchObject({ draft: null, drafting: { state: 'working', makes: 1 } });
  finish();
  const first = await view('mei-lin', 'payroll-changes');
  expect(first.draft.steps.map((s) => [s.name, s.evidence[0].state])).toEqual([['Close the changes', 'shown'], ['Pay people', 'shown']]);
  expect(first).toMatchObject({ draft: { number: 1 }, previous: null, goBack: null, questions: { open: [{ id: 'q1', isMine: true }] } });
  const rows = sourcesFor(await record('payroll-changes'), person('mei-lin'))!.rows!;
  expect(rows.map((r) => r.status)).toEqual(['read', 'transcribing', 'on_hold']);
  await go((f) => sendAnswer(none, f), { questionId: 'q1', text: 'By email' });
  await go(startDraft, { from: '1' });
  finish();
  expect(await view('mei-lin', 'payroll-changes')).toMatchObject({ draft: { number: 2 }, questions: { open: [] } });
});

test('a first draft with nothing left to read fails instead of being empty', async () => {
  as('mei-lin');
  await run(startDraft, { from: '0' }, 'payroll-changes');
  await changeData(({ records }) => {
    const r = records.find((x) => x.id === 'payroll-changes')!;
    r.sources = r.sources.filter((s) => s.id !== 's1');
  });
  finish();
  expect(await making('mei-lin', 'payroll-changes')).toMatchObject({ state: 'failed', makes: 1 });
  await run(retryDraft, { job: (await job('payroll-changes'))!.id }, 'payroll-changes');
  expect(await making('mei-lin', 'payroll-changes')).toEqual({ state: 'nothing_to_read', makes: 1 });
});

test('a process without a sample draft says so, to its owner only', () => {
  const { firstDraft: _, ...rest } = PROCESSES.find((p) => p.id === 'payroll-changes')!;
  expect(draftingFor(rest, person('mei-lin'))).toEqual({ state: 'no_sample' });
});

test('nobody but the owner can start one, on any process', async () => {
  await send('q3');
  const before = await all();
  for (const p of (await getData()).records) {
    for (const who of PEOPLE) {
      if (roleFor(p, who) === 'owner') continue;
      as(who.id);
      await run(startDraft, { from: `${p.draft?.number ?? 0}` }, p.id);
    }
  }
  await run(startDraft, { from: '0' }, 'made-up');
  // Being verified now.
  as('mei-lin');
  await run(startDraft, { from: '3' }, 'onboarding');
  expect(await all()).toBe(before);
});
