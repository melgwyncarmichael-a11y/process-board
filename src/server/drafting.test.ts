import { changesBetween } from '@/lib/changes';
import { roleFor } from './access';
import { draftFor } from './draft';
import { keepDraft, retryDraft, startDraft } from './draft-actions';
import { draftingFor, settle } from './drafting';
import { addCompany } from './company-actions';
import { goBack } from './go-back';
import { homeFor } from './home';
import { answerCompany, changeAnswer, passOn, saveUnsent, sendAnswer } from './question-actions';
import { questionsFor } from './questions';
import { PEOPLE, PROCESSES } from './sample-data';
import { answerConsent, removeSource } from './source-actions';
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

const company = (answer: string) => run(answerCompany, { questionId: 'q4', answer });
const make = async () => {
  await start((await record()).draft!.number);
  finish();
};
const back = async () => run(goBack, { from: `${(await record()).draft!.number}` });
const hasCompanyStep = async () => (await record()).draft!.steps.some((s) => s.id === 'send-score');

test('going back twice: an answer the draft already holds is still used, not new', async () => {
  await company('yes');
  await make();
  await back();
  expect((await view()).questions.answered[0]).toMatchObject({ id: 'q4', draft: 4, canChange: true });
  await back();
  const v = await view();
  expect(v.draft.number).toBe(5);
  expect(await hasCompanyStep()).toBe(true);
  expect(v.drafting).toBeNull();
  expect(v.questions.answered[0].canChange).toBe(false);
  expect(v.draft.steps.find((s) => s.id === 'interview')!.answers).toMatchObject([{ text: "Yes, it's an outside company.", used: true }]);
});

test('an answer changed in between is new, and takes the step off again', async () => {
  await company('yes');
  await make();
  await back();
  await run(changeAnswer, { questionId: 'q4' });
  await company('no');
  await back();
  expect(await hasCompanyStep()).toBe(true);
  const v = await view();
  expect(v.drafting).toMatchObject({ state: 'can_start', answers: 1 });
  expect(v.draft.steps.find((s) => s.id === 'interview')!.answers.map((a) => [a.text.slice(0, 3), a.used])).toEqual([['Yes', true], ['No,', false]]);
  await make();
  expect(await hasCompanyStep()).toBe(false);
  const { draft } = await view();
  expect(draft.rows.map((r) => r.name)).not.toContain('TalentCheck');
  expect(draft.arrows.some((a) => [a.from, a.to].includes('send-score'))).toBe(false);
  expect(draft.steps.find((s) => s.id === 'interview')!.answers).toMatchObject([{ text: "No, it's one of our teams.", used: true }]);
});

test('"No" adds no step, even when the company is on the list', async () => {
  await run((f) => addCompany({ values: { name: '', does: '' }, errors: {} }, f), { name: 'TalentCheck', does: 'Tests people' });
  await company('no');
  await make();
  expect(await hasCompanyStep()).toBe(false);
});

test('a source withdrawn before the draft adds no step, until it can be used again', async () => {
  await company('yes');
  await send('q3');
  const consent = async (answer: string) => {
    as('farah-aziz');
    await run(answerConsent, { sourceId: 's5', answer });
    as('arjun-rao');
  };
  await consent('refused');
  expect(await making()).toMatchObject({ answers: 1 });
  await make();
  expect((await record()).draft!.number).toBe(3);
  expect(JSON.stringify(await view())).not.toMatch(/Send the test score|when the test is booked/);
  // Nothing more to use, so no draft that would change nothing.
  expect(await making()).toBeNull();
  await consent('given');
  expect(await making()).toMatchObject({ answers: 1 });
  await make();
  expect(await hasCompanyStep()).toBe(true);
});

test('"No" takes the step off, even when the source behind it has been removed', async () => {
  await company('yes');
  await make();
  await back();
  await run(changeAnswer, { questionId: 'q4' });
  await company('no');
  await back();
  await run(removeSource, { sourceId: 's5' });
  expect(await hasCompanyStep()).toBe(true);
  expect(await making()).toMatchObject({ answers: 1 });
  await make();
  expect(await hasCompanyStep()).toBe(false);
});

test('a source withdrawn while the AI works adds no step either', async () => {
  await company('yes');
  await start();
  as('farah-aziz');
  await run(answerConsent, { sourceId: 's5', answer: 'refused' });
  finish();
  expect((await record()).draft!.number).toBe(3);
  expect(await hasCompanyStep()).toBe(false);
});

test.each([
  ['answered, and a draft used it', async () => { await send('q1'); await make(); }, 'Arjun Rao has already answered this.'],
  [
    'passed on, then answered',
    async () => {
      await run((f) => passOn({ values: { personId: '' }, errors: {} }, f), { questionId: 'q1', personId: 'farah-aziz' });
      as('farah-aziz');
      await send('q1');
    },
    'Farah Aziz has already answered this.',
  ],
  [
    'its source removed',
    () => run(removeSource, { sourceId: 's8' }),
    "A source behind this question was removed, so the AI isn't asking it any more. Copy your words if you'll need them.",
  ],
])('words sent from an old page are not lost in silence: %s', async (_, meanwhile, message) => {
  await meanwhile();
  as('mei-lin');
  expect(await send('q1', 'From Mei')).toEqual({ values: { text: 'From Mei' }, errors: { text: message } });
  // A viewer learns nothing by trying.
  as('ben-carter');
  expect(await send('q1', 'x')).toBe('to /p/recruitment/draft');
});

test('a question goes when its source is removed, but its answer stays', async () => {
  await send('q3', 'Talent searches further.');
  await run(removeSource, { sourceId: 's1' });
  const { questions } = await view();
  expect(questions).toMatchObject({ paused: 0, open: [{ id: 'q4' }] });
  expect(questions.answered.map((a) => a.id)).toEqual(['q3']);
  await run(removeSource, { sourceId: 's4' });
  expect((await view()).questions.answered).toMatchObject([{ id: 'q3', ask: null, text: 'Talent searches further.' }]);
});

test('Sources says how many open questions go with a source', async () => {
  const rows = sourcesFor(await record(), person('arjun-rao'))!.rows!;
  expect(rows.filter((r) => r.openQuestions > 0).map((r) => [r.id, r.openQuestions])).toEqual([['s1', 2], ['s4', 1], ['s5', 1], ['s8', 1]]);
});

test('whatever people do, and in any order, the draft agrees with the answers it used', async () => {
  let seed = 7;
  const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  let drafts = 0;
  for (let walk = 0; walk < 100; walk++) {
    jar = new Map();
    const did: string[] = [];
    const act = async (name: string, how: () => Promise<unknown> | void) => {
      did.push(name);
      await how();
    };
    for (let i = 0; i < 40; i++) {
      as('arjun-rao');
      const before = (await record()).draft!.number;
      const q = `q${1 + pick(3)}`;
      const moves: (() => Promise<unknown>)[] = [
        () => act(`send ${q}`, () => send(q, `words ${i}`)),
        () => act(`change ${q}`, () => run(changeAnswer, { questionId: q })),
        () => act('yes', () => company('yes')),
        () => act('no', () => company('no')),
        () => act('change q4', () => run(changeAnswer, { questionId: 'q4' })),
        () => act('start', () => start(before)),
        () => act('start, fail', () => start(before, { fail: '1' })),
        () => act('wait', () => void wait(4000 + pick(15_000))),
        () => act('make', make),
        () => act('back', back),
        () => act('retry', async () => run(retryDraft, { job: (await job())?.id ?? '' })),
        () => act('consent', () => {
          as('farah-aziz');
          return run(answerConsent, { sourceId: 's5', answer: pick(3) ? 'given' : 'refused' });
        }),
      ];
      await moves[pick(moves.length)]();
      const { draft, earlierDrafts, questions } = await record();
      const { number, steps, arrows, rows, uses } = draft!;
      if (number !== before) drafts++;
      const how = did.join(', ');
      const ids = steps.map((s) => s.id);
      expect([...earlierDrafts!, draft!].map((d) => d.number), how).toEqual(Array.from({ length: number }, (_, n) => n + 1));
      expect(new Set(ids).size, how).toBe(ids.length);
      for (const a of arrows) expect(ids, how).toEqual(expect.arrayContaining([a.from, a.to]));
      expect(new Set(steps.map((s) => s.rowId)), how).toEqual(new Set(rows.map((r) => r.id)));
      expect(ids.includes('send-score'), how).toBe(Boolean(uses.find((u) => u.questionId === 'q4')?.text.startsWith('Yes')));
      expect(questions!.every((x) => x.answer || x.draft === number || !ids.includes(x.stepId)), how).toBe(true);
    }
  }
  expect(drafts).toBeGreaterThan(300);
}, 30_000);
