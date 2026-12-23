import { capabilitiesFor, roleFor, summaryFor } from './access';
import { areasFor } from './areas';
import { draftFor } from './draft';
import { homeFor } from './home';
import { openQuestions } from './question-status';
import { questionsFor } from './questions';
import { PEOPLE, PROCESSES, type ProcessRecord, type QuestionRecord } from './sample-data';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const recruitment = PROCESSES.find((p) => p.id === 'recruitment')!;
const having = (record: ProcessRecord, id: string, changes: Partial<QuestionRecord>): ProcessRecord => ({
  ...record,
  questions: record.questions!.map((q) => (q.id === id ? { ...q, ...changes } : q)),
});
/** Everyone in this source says no. */
const refusing = (record: ProcessRecord, sourceId: string): ProcessRecord => ({
  ...record,
  sources: record.sources.map((s) =>
    s.id === sourceId ? { ...s, consent: { type: 'people', people: [{ personId: 'farah-aziz', answer: 'refused' }] } } : s,
  ),
});
const view = (record: ProcessRecord, who: string) => questionsFor(record, person(who))!;
const open = (record: ProcessRecord, who: string) =>
  view(record, who).open.map((q) => [q.id, q.for, q.isMine, q.canAnswer, q.canAsk.map((c) => c.id)]);

test('the sample questions add up', () => {
  const counts = PROCESSES.filter((p) => p.questions).map((p) => [
    p.id,
    openQuestions(p).length,
    openQuestions(p).filter((q) => q.kind === 'pushback').length,
  ]);
  expect(counts).toEqual([
    ['onboarding', 0, 0],
    ['recruitment', 4, 1],
    ['supplier-onboarding', 2, 0],
  ]);
  for (const p of PROCESSES) {
    for (const q of p.questions ?? []) {
      const label = `${p.id} ${q.id}`;
      expect(p.draft!.steps.map((s) => s.id), label).toContain(q.stepId);
      expect(q.draft, label).toBeLessThanOrEqual(p.draft!.number);
      if (!q.answer) expect(capabilitiesFor(p, person(q.forId)).canAnswerQuestions, label).toBe(true);
      expect(q.because.length, label).toBeGreaterThan(0);
      for (const { sourceId, quote } of q.because) {
        expect(p.sources.find((s) => s.id === sourceId)?.used, label).toBe(true);
        expect(quote.map((x) => (typeof x === 'string' ? x : x.label)).join('').length, label).toBeLessThanOrEqual(200);
      }
    }
  }
});

test('yours come first; the owner can answer or pass on any, but only the owner says what an outside company is', () => {
  expect(open(recruitment, 'arjun-rao')).toEqual([
    ['q3', 'Arjun Rao', true, true, ['farah-aziz', 'mei-lin']],
    ['q4', 'Arjun Rao', true, true, []],
    ['q1', 'Mei Lin', false, true, ['farah-aziz']],
    ['q2', 'Mei Lin', false, true, ['farah-aziz']],
  ]);
  expect(open(recruitment, 'mei-lin').map((q) => q.slice(0, 4))).toEqual([
    ['q1', 'Mei Lin', true, true],
    ['q2', 'Mei Lin', true, true],
    ['q3', 'Arjun Rao', false, false],
    ['q4', 'Arjun Rao', false, false],
  ]);
  for (const who of ['farah-aziz', 'daniel-ong']) {
    expect(view(recruitment, who).open.some((q) => q.canAnswer || q.canAsk.length > 0), who).toBe(false);
  }
});

test('people without a part in the work get nothing', () => {
  for (const p of PROCESSES) {
    for (const who of PEOPLE) {
      const role = roleFor(p, who);
      expect(questionsFor(p, who) !== null, `${p.id} ${who.id}`).toBe(Boolean(role && role !== 'viewer' && p.draft));
    }
  }
});

test('unsent words go only to the person who typed them', () => {
  const record = having(recruitment, 'q3', { unsent: { 'arjun-rao': { text: 'We try twice', at: '2026-12-22T09:42:00+08:00' } } });
  expect(view(record, 'arjun-rao').open[0].unsent?.text).toBe('We try twice');
  for (const who of PEOPLE.filter((p) => p.id !== 'arjun-rao')) {
    expect(JSON.stringify([draftFor(record, who), homeFor(who, [record])]), who.id).not.toContain('We try twice');
  }
});

test('a question is paused while a source behind it cannot be used, everywhere at once', () => {
  const record = refusing(recruitment, 's4');
  const seen = view(record, 'arjun-rao');
  expect(seen.open.map((q) => q.id)).toEqual(['q4', 'q1', 'q2']);
  expect(seen.paused).toBe(1);
  expect(summaryFor(record, person('mei-lin'))).toMatchObject({ draft: { openQuestions: 3 } });
  expect(areasFor(person('mei-lin'), [record]).rows[0].openQuestions).toBe(3);
  expect(homeFor(person('arjun-rao'), [record]).tasks.map((t) => t.title)).toContain('1 question from the AI');
  const draft = draftFor(record, person('mei-lin'))!;
  if (!draft.canSee || !draft.draft) throw new Error('no draft');
  expect(draft.draft.steps.find((s) => s.id === 'check-shortlist')!.hasQuestion).toBe(false);
  expect(JSON.stringify(draft)).not.toMatch(/turns down the whole shortlist|too junior/);
  // One source of two is enough: the wording may repeat either.
  expect(view(refusing(recruitment, 's8'), 'mei-lin').open.map((q) => q.id)).not.toContain('q1');
  const removed = { ...recruitment, sources: recruitment.sources.filter((s) => s.id !== 's4') };
  // Removed for good, so it isn't waiting for anything.
  expect(view(removed, 'mei-lin').paused).toBe(0);
  expect(view(removed, 'mei-lin').open.map((q) => q.id)).not.toContain('q3');
});

test('an answer closes the question everywhere, and is kept for the next draft', () => {
  const answer = { by: 'arjun-rao', at: '2026-12-18T09:30:00+08:00', text: 'Talent tries again' };
  const record = having(recruitment, 'q3', { answer });
  expect(summaryFor(record, person('mei-lin'))).toMatchObject({ draft: { openQuestions: 3 } });
  const [done] = view(record, 'arjun-rao').answered;
  expect(done).toMatchObject({ id: 'q3', by: 'Arjun Rao', at: '18 Dec', text: 'Talent tries again', draft: 2, canChange: true });
  expect(view(record, 'mei-lin').answered[0].canChange).toBe(false);
  const draft = draftFor(record, person('mei-lin'))!;
  if (!draft.canSee || !draft.draft) throw new Error('no draft');
  expect(draft.draft.steps.find((s) => s.id === 'check-shortlist')).toMatchObject({
    hasQuestion: false,
    answers: [{ text: 'Talent tries again', by: 'Arjun Rao', at: '18 Dec' }],
  });
  // The answer is their own words. The question may repeat someone else's.
  expect(view(refusing(record, 's4'), 'mei-lin').answered[0]).toMatchObject({ ask: null, text: 'Talent tries again' });
});

test('answers to an earlier draft are listed, stay on their steps, and cannot be changed', () => {
  const seen = view(PROCESSES[0], 'siti-rahman');
  expect(seen.answered.map((a) => [a.by, a.draft, a.canChange])).toEqual([
    ['Siti Rahman', 2, false],
    ['Raj Kumar', 2, false],
  ]);
  const draft = draftFor(PROCESSES[0], person('mei-lin'))!;
  if (!draft.canSee || !draft.draft) throw new Error('no draft');
  expect(draft.draft.steps.flatMap((s) => s.answers.map((a) => [s.id, a.by, a.used]))).toEqual([
    ['ask-it-laptop', 'Raj Kumar', true],
    ['email-salary', 'Siti Rahman', true],
  ]);
});

test('someone who may no longer answer has no task, and the owner can still pass it on', () => {
  const members = recruitment.members.map((m) => (m.personId === 'mei-lin' ? { ...m, role: 'approver' as const } : m));
  const record = { ...recruitment, members };
  expect(homeFor(person('mei-lin'), [record]).tasks.filter((t) => t.kind === 'answer')).toEqual([]);
  expect(view(record, 'mei-lin').open.every((q) => !q.canAnswer)).toBe(true);
  expect(open(record, 'arjun-rao')[2]).toEqual(['q1', 'Mei Lin', false, true, ['farah-aziz']]);
});
