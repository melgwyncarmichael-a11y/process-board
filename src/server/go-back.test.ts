import { areasFor } from './areas';
import { draftFor } from './draft';
import { goBack } from './go-back';
import { homeFor } from './home';
import { saveUnsent, sendAnswer } from './question-actions';
import { questionsFor } from './questions';
import { PEOPLE, PROCESSES } from './sample-data';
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
  for (const [key, value] of Object.entries({ processId: 'recruitment', ...fields })) data.append(key, value);
  return data;
};
const back = (from: number, processId = 'recruitment') => goBack(form({ processId, from: `${from}` })).catch((e: Error) => e.message);
const record = async (id = 'recruitment') => (await getData()).records.find((r) => r.id === id)!;
const openIds = async () => questionsFor(await record(), person('arjun-rao'))!.open.map((q) => q.id);
const view = async (who = 'arjun-rao') => {
  const v = draftFor(await record(), person(who));
  if (!v?.canSee || !v.draft) throw new Error('no draft');
  return v;
};

beforeEach(() => {
  jar = new Map();
  as('arjun-rao');
});

test('makes a copy with the next number, and keeps the one it leaves', async () => {
  expect(await back(2)).toBe('to /p/recruitment/draft');
  const { draft, earlierDrafts } = await record();
  const [first] = PROCESSES.find((p) => p.id === 'recruitment')!.earlierDrafts!;
  expect(draft).toEqual({ ...first, number: 3, copyOf: { number: 1, by: 'arjun-rao', at: '2026-12-18T09:30:00+08:00' } });
  expect(earlierDrafts!.map((d) => d.number)).toEqual([1, 2]);
  expect(await view()).toMatchObject({ previous: { number: 2 }, copyOf: { number: 1, by: 'Arjun Rao', at: '18 Dec' } });
  const { records, activity } = await getData();
  const log = (who: string) => homeFor(person(who), records, undefined, activity).activity.map((a) => `${a.actor} ${a.text}`);
  expect(log('mei-lin')[0]).toBe('Arjun Rao went back to draft 1 of Recruitment');
  expect(log('ben-carter').join()).not.toContain('went back');
});

test('the page says beforehand what comes along, and that is what happens', async () => {
  expect((await view()).goBack).toEqual({
    state: 'yes', to: 1, makes: 3, open: 4, coming: 3, returning: 0,
    aside: [{ name: 'Check the shortlist', count: 1 }],
  });
  await back(2);
  expect(await openIds()).toEqual(['q4', 'q1', 'q2']);
  expect(areasFor(person('mei-lin'), (await getData()).records).rows.find((r) => r.name === 'Recruitment')!.openQuestions).toBe(3);
  const tasks = homeFor(person('arjun-rao'), (await getData()).records).tasks.map((t) => t.title);
  expect(tasks).toContain('1 question from the AI');
  expect((await view()).goBack).toMatchObject({ to: 2, makes: 4, open: 3, coming: 3, returning: 1, aside: [] });
});

test('going back again undoes it, with typed words and answers where they were', async () => {
  await saveUnsent(form({ questionId: 'q3', text: 'Half an answer' }));
  await saveUnsent(form({ questionId: 'q1', text: 'On a step both drafts have' }));
  as('mei-lin');
  await sendAnswer({ values: { text: '' }, errors: {} }, form({ questionId: 'q2', text: 'The hiring manager' })).catch(() => {});
  as('arjun-rao');
  await back(2);
  const between = await view();
  expect(between.questions.open.find((q) => q.id === 'q1')!.unsent!.text).toBe('On a step both drafts have');
  expect(between.draft.steps.find((s) => s.id === 'make-offer')!.answers).toHaveLength(1);
  await back(3);
  const again = await view();
  expect(again.draft.number).toBe(4);
  expect(again.draft.steps.map((s) => s.id)).toContain('check-shortlist');
  expect(await openIds()).toEqual(['q3', 'q4', 'q1']);
  expect(again.questions.open[0].unsent!.text).toBe('Half an answer');
  expect(again.questions.answered.map((a) => [a.id, a.draft])).toEqual([['q2', 4]]);
});

test('words for a question that was set aside meanwhile are not dropped in silence', async () => {
  await back(2);
  const reply = await sendAnswer({ values: { text: '' }, errors: {} }, form({ questionId: 'q3', text: 'My answer' }));
  expect(reply).toEqual({
    values: { text: 'My answer' },
    errors: { text: "The draft has changed and no longer has this step, so the question is set aside. Copy your words if you'll need them." },
  });
  // Ben learns nothing by asking.
  as('ben-carter');
  await expect(sendAnswer({ values: { text: '' }, errors: {} }, form({ questionId: 'q3', text: 'x' }))).rejects.toThrow('to /p/recruitment/draft');
});

test('pressed twice at once makes one draft', async () => {
  await saveUnsent(form({ questionId: 'q3', text: 'x' }));
  await Promise.all([back(2), back(2)]);
  expect((await record()).draft!.number).toBe(3);
  expect((await record()).earlierDrafts).toHaveLength(2);
});

test('only the owner can, and only from the draft on their page', async () => {
  const before = JSON.stringify((await getData()).records);
  for (const { id } of PEOPLE.filter((p) => p.id !== 'arjun-rao')) {
    as(id);
    expect(await back(2), id).toBe('to /p/recruitment/draft');
    const seen = draftFor(await record(), person(id));
    expect(seen?.canSee && seen.draft ? seen.goBack : null, id).toBeNull();
  }
  as('arjun-rao');
  await back(1);
  await back(3);
  await goBack(form({ from: '' })).catch(() => {});
  expect(await back(2, 'made-up')).toBe('to /p/made-up/draft');
  as('omar-hassan');
  await back(1, 'supplier-onboarding');
  expect(JSON.stringify((await getData()).records)).toBe(before);
});

test('not while a version is being verified', async () => {
  as('mei-lin');
  await back(3, 'onboarding');
  expect((await record('onboarding')).draft!.number).toBe(3);
  const v = draftFor(await record('onboarding'), person('mei-lin'));
  expect(v?.canSee && v.draft && v.goBack).toEqual({ state: 'being_verified', to: 2, version: 1 });
});
