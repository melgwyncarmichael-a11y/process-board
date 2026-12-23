import { homeFor } from './home';
import { answerCompany, changeAnswer, passOn, saveUnsent, sendAnswer } from './question-actions';
import { questionsFor } from './questions';
import { PEOPLE, type QuestionRecord } from './sample-data';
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
const form = (questionId: string, fields: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ processId: 'recruitment', questionId, ...fields })) data.append(key, value);
  return data;
};
const record = async () => (await getData()).records.find((r) => r.id === 'recruitment')!;
const question = async (id: string): Promise<QuestionRecord> => (await record()).questions!.find((q) => q.id === id)!;
const send = (id: string, text: string) =>
  sendAnswer({ values: { text: '' }, errors: {} }, form(id, { text })).catch((e: Error) => e.message);
const pass = (id: string, personId: string) =>
  passOn({ values: { personId: '' }, errors: {} }, form(id, { personId })).catch((e: Error) => e.message);
const company = (id: string, answer: string) => answerCompany(form(id, { answer })).catch((e: Error) => e.message);
const change = (id: string) => changeAnswer(form(id)).catch((e: Error) => e.message);
const BACK = 'to /p/recruitment/draft#questions';
const log = async (who: string) => {
  const { records, activity } = await getData();
  return homeFor(person(who), records, undefined, activity).activity.map((a) => `${a.actor} ${a.text}`);
};
const refuse = (sourceId: string) =>
  changeData((data) => {
    const source = data.records.find((r) => r.id === 'recruitment')!.sources.find((s) => s.id === sourceId)!;
    source.consent = { type: 'people', people: [{ personId: 'farah-aziz', answer: 'refused' }] };
  });

beforeEach(() => {
  jar = new Map();
  as('arjun-rao');
});

test('sending keeps the words, who and when, and clears what was saved', async () => {
  await saveUnsent(form('q3', { text: 'half' }));
  expect(await send('q3', '  Talent tries again.\r\n\r\nThen we post it.  ')).toBe(BACK);
  const q = await question('q3');
  expect(q.answer).toEqual({ by: 'arjun-rao', at: '2026-12-18T09:30:00+08:00', text: 'Talent tries again.\n\nThen we post it.' });
  expect(q.unsent).toBeUndefined();
  expect((await log('mei-lin'))[0]).toBe('Arjun Rao answered a question in Recruitment');
  expect((await log('ben-carter')).join()).not.toContain('answered a question');
});

test.each([
  ['', 'Write your answer first.'],
  [' \n ', 'Write your answer first.'],
  ['x'.repeat(1001), 'Use 1,000 characters or fewer. This has 1,001.'],
])('"%.5s" is not an answer', async (text, problem) => {
  expect(await send('q3', text)).toMatchObject({ errors: { text: problem } });
  expect((await question('q3')).answer).toBeUndefined();
});

test('two at once: the first stays, and the second is told and keeps the words', async () => {
  await changeData(() => {});
  vi.mocked(getViewer).mockResolvedValueOnce(person('mei-lin')).mockResolvedValueOnce(person('arjun-rao'));
  const [first, second] = await Promise.all([send('q1', 'Before'), send('q1', 'After')]);
  expect(first).toBe(BACK);
  expect(second).toEqual({ values: { text: 'After' }, errors: { text: 'Mei Lin has already answered this.' } });
  expect((await question('q1')).answer?.text).toBe('Before');
});

test('sending after it was passed on says so, and keeps the words', async () => {
  as('mei-lin');
  await pass('q1', 'farah-aziz');
  expect(await send('q1', 'My answer')).toEqual({
    values: { text: 'My answer' },
    errors: { text: 'This question has been passed to someone else.' },
  });
  expect((await question('q1')).answer).toBeUndefined();
});

test('a paused question takes no answer, and the words wait until it is back', async () => {
  await refuse('s4');
  const reply = await send('q3', 'Talent tries again');
  expect(reply).toMatchObject({
    values: { text: 'Talent tries again' },
    errors: { text: expect.stringMatching(/^This question is paused, because a source it rests on can't be used now\./) },
  });
  const q = await question('q3');
  expect(q.answer).toBeUndefined();
  expect(q.unsent?.['arjun-rao'].text).toBe('Talent tries again');
});

test('saving keeps each person their own words, at the real time', async () => {
  expect((await saveUnsent(form('q1', { text: 'Owner' }))).saved).toMatch(/^at \d\d:\d\d$/);
  as('mei-lin');
  await saveUnsent(form('q1', { text: 'Mine' }));
  const { unsent } = await question('q1');
  expect(unsent!['arjun-rao'].text).toBe('Owner');
  expect(unsent!['mei-lin'].text).toBe('Mine');
  expect(Math.abs(Date.now() - Date.parse(unsent!['mei-lin'].at))).toBeLessThan(5000);
  await saveUnsent(form('q1', { text: '' }));
  expect((await question('q1')).unsent).not.toHaveProperty('mei-lin');
  // Too long to send is still worth keeping, up to a point.
  await saveUnsent(form('q1', { text: 'x'.repeat(50_000) }));
  expect((await question('q1')).unsent!['mei-lin'].text).toHaveLength(10_000);
});

test('a save that arrives late brings nothing back', async () => {
  await send('q3', 'Done');
  expect(await saveUnsent(form('q3', { text: 'late' }))).toEqual({});
  expect((await question('q3')).unsent).toBeUndefined();
  as('mei-lin');
  await pass('q1', 'farah-aziz');
  expect(await saveUnsent(form('q1', { text: 'late' }))).toEqual({});
  expect((await question('q1')).unsent).toBeUndefined();
});

test('passing on moves the task, deletes the words, and names no one in the activity', async () => {
  await saveUnsent(form('q3', { text: 'My guess' }));
  expect(await pass('q3', 'farah-aziz')).toBe(BACK);
  const q = await question('q3');
  expect(q).toMatchObject({ forId: 'farah-aziz', due: { date: '2026-12-25' } });
  expect(q.unsent).toBeUndefined();
  const { records } = await getData();
  const tasks = (id: string) => homeFor(person(id), records).tasks.filter((t) => t.kind === 'answer').map((t) => t.title);
  expect(tasks('farah-aziz')).toEqual(['1 question from the AI']);
  // The outside company question stays with him.
  expect(tasks('arjun-rao')).toEqual(['1 question from the AI']);
  expect((await log('mei-lin'))[0]).toBe('Arjun Rao asked someone else to answer a question in Recruitment');
});

test.each(['', 'nobody', 'daniel-ong', 'ben-carter', 'arjun-rao', 'priya-nair'])('cannot pass a question to "%s"', async (id) => {
  expect(await pass('q3', id)).toMatchObject({ errors: { personId: 'Choose someone from the list.' } });
  expect((await question('q3')).forId).toBe('arjun-rao');
});

test('an outside company: yes adds it once, and changing to no takes it off', async () => {
  const names = async () => ((await record()).companies ?? []).map((c) => c.name);
  expect(await Promise.all([company('q4', 'yes'), company('q4', 'yes')])).toEqual([BACK, BACK]);
  expect(await names()).toEqual(['TalentCheck']);
  expect((await question('q4')).answer?.text).toBe("Yes, it's an outside company.");
  expect(await change('q4')).toBe('to /p/recruitment/draft#q-q4');
  expect(await names()).toEqual([]);
  await company('q4', 'no');
  expect(await names()).toEqual([]);
  expect((await question('q4')).answer?.text).toBe("No, it's one of our teams.");
});

test('a company already on the list is not added twice, and stays if the answer changes', async () => {
  await changeData((data) => {
    data.records.find((r) => r.id === 'recruitment')!.companies = [{ id: 'c', name: 'talentcheck', does: 'Tests' }];
  });
  await company('q4', 'yes');
  await change('q4');
  expect((await record()).companies).toEqual([{ id: 'c', name: 'talentcheck', does: 'Tests' }]);
});

test('changing an answer opens the question again, for that person, with their words', async () => {
  await send('q1', 'Owner says');
  as('mei-lin');
  await change('q1');
  expect((await question('q1')).answer?.text).toBe('Owner says');
  as('arjun-rao');
  expect(await change('q1')).toBe('to /p/recruitment/draft#q-q1');
  const [first] = questionsFor(await record(), person('arjun-rao'))!.open.filter((q) => q.id === 'q1');
  expect(first).toMatchObject({ isMine: true, unsent: { text: 'Owner says' } });
});

test.each([
  ['farah-aziz', 'recruitment', 'q3'],
  ['daniel-ong', 'recruitment', 'q3'],
  ['ben-carter', 'recruitment', 'q3'],
  ['priya-nair', 'recruitment', 'q3'],
  ['mei-lin', 'recruitment', 'q3'],
  ['mei-lin', 'recruitment', 'q4'],
  ['arjun-rao', 'recruitment', 'made-up'],
  ['arjun-rao', 'made-up', 'q3'],
  ['siti-rahman', 'onboarding', 'q2'],
])('%s can do nothing to %s %s', async (who, processId, questionId) => {
  as(who);
  const before = JSON.stringify((await getData()).records);
  const fields = { processId, text: 'x', personId: 'farah-aziz', answer: 'yes' };
  await saveUnsent(form(questionId, fields));
  const start = { values: { text: '', personId: '' }, errors: {} };
  // People who can see the question are told why. Anyone else learns nothing.
  const seen = questionId === 'q3' && ['farah-aziz', 'daniel-ong', 'mei-lin'].includes(who) && processId === 'recruitment';
  const sent = sendAnswer(start, form(questionId, fields));
  if (seen) expect(await sent).toMatchObject({ errors: { text: 'This question has been passed to someone else.' } });
  // Siti works on onboarding, so she can see who answered this one.
  else if (processId === 'onboarding') expect(await sent).toMatchObject({ values: { text: 'x' }, errors: { text: expect.stringMatching(/ has already answered this\.$/) } });
  else await expect(sent).rejects.toThrow(`to /p/${processId}/draft`);
  for (const act of [() => passOn(start, form(questionId, fields)), () => answerCompany(form(questionId, fields)), () => changeAnswer(form(questionId, fields))]) {
    await expect(act()).rejects.toThrow(`to /p/${processId}/draft`);
  }
  expect(JSON.stringify((await getData()).records)).toBe(before);
});

test('words cannot be sent as the answer to a company question, or yes to any other', async () => {
  await send('q4', 'Perhaps');
  await company('q3', 'yes');
  await company('q4', 'perhaps');
  expect((await question('q4')).answer).toBeUndefined();
  expect((await question('q3')).answer).toBeUndefined();
});
