import { changesBetween } from '@/lib/changes';
import { roleFor } from './access';
import { draftFor } from './draft';
import { PEOPLE, PROCESSES, type ProcessRecord } from './sample-data';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const record = (id: string) => PROCESSES.find((p) => p.id === id)!;
const seen = (r: ProcessRecord, who: string) => {
  const view = draftFor(r, person(who));
  if (!view?.canSee || !view.draft) throw new Error('no draft');
  return view;
};
const say = (id: string, who: string) => {
  const { previous, draft } = seen(record(id), who);
  return changesBetween(previous!, draft).map((c) => c.before + c.name + c.after);
};
const refusing = (r: ProcessRecord, sourceId: string): ProcessRecord => ({
  ...r,
  sources: r.sources.map((s) =>
    s.id === sourceId ? { ...s, consent: { type: 'people', people: [{ personId: 'farah-aziz', answer: 'refused' }] } } : s,
  ),
});

test('what changed in the sample drafts', () => {
  expect(say('recruitment', 'mei-lin')).toEqual([
    'Post the advert now waits 1 week, not 2 days.',
    'Added Check the shortlist, done by Hiring manager.',
    'Book interviews moved from HR operations to Talent.',
  ]);
  expect(say('onboarding', 'mei-lin')).toEqual([
    'Added Deliver laptop, done by TechSupply, an outside company.',
    'Set up laptop and accounts now waits 3 days.',
  ]);
  expect(seen(record('supplier-onboarding'), 'omar-hassan')).toMatchObject({ previous: null, goBack: null });
});

test('the sample drafts and pairs add up', () => {
  for (const p of PROCESSES) {
    for (const d of [...(p.earlierDrafts ?? []), ...(p.draft ? [p.draft] : [])]) {
      const label = `${p.id} draft ${d.number}`;
      const ids = d.steps.map((s) => s.id);
      expect(d.number, label).toBeLessThanOrEqual(p.draft!.number);
      for (const s of d.steps) expect(d.rows.map((r) => r.id), label).toContain(s.rowId);
      for (const a of d.arrows) expect(ids, label).toEqual(expect.arrayContaining([a.from, a.to]));
      for (const { sourceId } of d.steps.flatMap((s) => s.evidence)) expect(p.sources.some((s) => s.id === sourceId), label).toBe(true);
      for (const { stepId, guide, people } of d.differences ?? []) {
        expect(ids, label).toContain(stepId);
        expect(p.sources.find((s) => s.id === guide.sourceId)!.consent.type, label).toBe('not_needed');
        for (const { quote } of [guide, people]) {
          expect(quote.map((x) => (typeof x === 'string' ? x : x.label)).join('').length, label).toBeLessThanOrEqual(200);
        }
      }
    }
  }
});

test('the earlier draft is sent as a picture only: no quotes, doubts or questions', () => {
  for (const id of ['onboarding', 'recruitment']) {
    const { previous } = seen(record(id), 'mei-lin');
    expect(Object.keys(previous!).sort()).toEqual(['arrows', 'number', 'rows', 'steps']);
    for (const s of previous!.steps) expect(Object.keys(s).sort()).toEqual(['id', 'name', 'rowId']);
  }
});

test('nobody without a part in the work is told an earlier draft exists', () => {
  for (const p of PROCESSES.filter((x) => x.earlierDrafts)) {
    for (const who of PEOPLE) {
      const role = roleFor(p, who);
      const view = draftFor(p, who);
      if (!role) expect(view, who.id).toBeNull();
      else if (role === 'viewer') expect(view, who.id).toEqual({ canSee: false });
      else expect(view, who.id).toMatchObject({ previous: { number: p.draft!.number - 1 } });
    }
  }
});

test('the guide and what people say, only when both can be used', () => {
  const { differences } = seen(record('recruitment'), 'mei-lin');
  expect(differences.hidden).toBe(0);
  expect(differences.shown).toMatchObject([
    {
      step: { id: 'agree-budget', name: 'Agree the role and budget' },
      guide: { state: 'shown', source: 'Hiring guide', at: 'section 2' },
      people: { state: 'shown', source: 'Vacancy tracker', at: 'row 21' },
    },
  ]);
  const held = seen(refusing(record('recruitment'), 's8'), 'mei-lin');
  expect(held.differences).toEqual({ shown: [], hidden: 1 });
  expect(JSON.stringify(held)).not.toContain('budget to be agreed');
  const removed = { ...record('recruitment'), sources: record('recruitment').sources.filter((s) => s.id !== 's1') };
  expect(seen(removed, 'mei-lin').differences).toEqual({ shown: [], hidden: 1 });
});
