import { draftFor } from './draft';
import { PEOPLE, PROCESSES, type ProcessRecord } from './sample-data';

const record = (id: string) => PROCESSES.find((p) => p.id === id)!;
const seen = (r: ProcessRecord, who = 'mei-lin') => {
  const view = draftFor(r, PEOPLE.find((p) => p.id === who)!);
  if (!view?.canSee || !view.draft) throw new Error('no draft');
  return view;
};
const recruitment = record('recruitment');
const total = (r: ProcessRecord) => seen(r).limits.read.reduce((sum, x) => sum + x.count, 0);

test('what the AI read for Recruitment, what it did not, and what to check', () => {
  expect(seen(recruitment).limits).toEqual({
    read: [
      { kind: 'chat', count: 1 },
      { kind: 'email', count: 2 },
      { kind: 'document', count: 4 },
      { kind: 'screenshot', count: 1 },
      { kind: 'audio', count: 1 },
    ],
    notRead: [{ id: 's10', name: 'HR–IT chat', why: 'on_hold' }],
    lost: 0,
    check: [{ id: 'make-offer', name: 'Make the offer', why: 'It rests on one line in a guide. Ask HR operations to check it.' }],
  });
});

test('a source someone withdrew is lost, not read, and one that was removed is neither', () => {
  const refused: ProcessRecord = {
    ...recruitment,
    sources: recruitment.sources.map((s) =>
      s.id === 's4' ? { ...s, consent: { type: 'people', people: [{ personId: 'farah-aziz', answer: 'refused' }] } } : s,
    ),
  };
  expect(total(refused)).toBe(8);
  expect(seen(refused).limits).toMatchObject({ lost: 1, notRead: [{ id: 's10' }] });
  expect(seen(refused).limits.check.map((c) => c.id)).toEqual(['shortlist', 'check-shortlist', 'make-offer']);
  const removed = { ...recruitment, sources: recruitment.sources.filter((s) => s.id !== 's4') };
  expect(total(removed)).toBe(8);
  expect(seen(removed).limits.lost).toBe(0);
});

test('read before, but not for this draft', () => {
  const later = { ...recruitment, draft: { ...recruitment.draft!, readBy: recruitment.draft!.readBy.filter((id) => id !== 's1') } };
  expect(seen(later).limits.notRead[0]).toEqual({ id: 's1', name: 'Hiring guide', why: 'ready' });
});

test('answers stay on their step after a draft has used them', () => {
  const { answersUsed, draft } = seen(record('onboarding'));
  expect(answersUsed).toBe(2);
  expect(draft.steps.find((s) => s.id === 'email-salary')!.answers).toEqual([
    { text: 'Yes, for the first month. After that payroll uses the HRIS.', by: 'Siti Rahman', at: '16 Dec', used: true },
  ]);
});
