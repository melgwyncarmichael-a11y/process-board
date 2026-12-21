import type { Answer } from '@/lib/sources';
import { capabilitiesFor, roleFor, summaryFor } from './access';
import { homeFor } from './home';
import { PEOPLE, PROCESSES, type ProcessRecord, type SourceRecord } from './sample-data';
import { countsOf, statusOf } from './source-status';
import { sourcesFor } from './sources';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const process = (id: string) => PROCESSES.find((p) => p.id === id)!;
const asked = (...answers: Answer[]): SourceRecord['consent'] => ({
  type: 'people',
  people: answers.map((answer, i) => ({ personId: PEOPLE[i].id, answer })),
});
const source = (rest: Partial<SourceRecord>): SourceRecord => ({
  id: 's',
  name: 'Chat',
  kind: 'chat',
  size: '1 KB',
  addedBy: 'mei-lin',
  consent: { type: 'not_needed' },
  ...rest,
});

test.each<[string, Partial<SourceRecord>]>([
  ['ready', {}],
  ['read', { used: true }],
  ['transcribing', { progress: 60 }],
  ['ready', { consent: asked('given', 'given') }],
  ['on_hold', { consent: asked('given', 'waiting') }],
  ['refused', { consent: asked('given', 'refused') }],
  ['refused', { consent: asked('waiting', 'refused', 'given') }],
  ['on_hold', { consent: { type: 'outside' } }],
  ['ready', { consent: { type: 'outside', note: 'By email', recordedBy: 'mei-lin' } }],
  // Taking consent back wins, even after a draft used it.
  ['refused', { used: true, consent: asked('refused') }],
  ['on_hold', { progress: 60, consent: asked('waiting') }],
])('%s: %o', (status, rest) => {
  expect(statusOf(source(rest))).toBe(status);
});

test('the sample processes add up', () => {
  const counts = Object.fromEntries(PROCESSES.map((p) => [p.id, countsOf(p.sources)]));
  const none = { read: 0, ready: 0, transcribing: 0, onHold: 0 };
  expect(counts).toEqual({
    onboarding: { ...none, read: 4, onHold: 1 },
    recruitment: { ...none, read: 9, onHold: 1 },
    'payroll-changes': { read: 0, ready: 1, transcribing: 1, onHold: 1 },
    'expense-claims': { ...none, read: 6 },
    'supplier-onboarding': { ...none, read: 3 },
    'disciplinary-cases': { ...none, read: 2 },
  });
  for (const p of PROCESSES) {
    expect(new Set(p.sources.map((s) => s.id)).size).toBe(p.sources.length);
    // Without a draft, nothing has been read.
    if (!p.draft) expect(p.sources.some((s) => s.used)).toBe(false);
    for (const s of p.sources) {
      const people = s.consent.type === 'people' ? s.consent.people : [];
      for (const id of [s.addedBy, ...people.map((x) => x.personId)]) {
        expect(roleFor(p, person(id)), `${id} on ${p.id}`).not.toBeNull();
      }
    }
  }
});

test('everyone gets exactly what their role allows, on every process', () => {
  for (const p of PROCESSES) {
    for (const who of PEOPLE) {
      const view = sourcesFor(p, who);
      const label = `${who.id} on ${p.id}`;
      if (!roleFor(p, who)) {
        expect(view, label).toBeNull();
        continue;
      }
      const can = capabilitiesFor(p, who);
      expect(view!.total, label).toBe(p.sources.length);
      expect(view!.canAdd, label).toBe(can.canAddSources);
      expect(view!.colleagues.length > 0, label).toBe(can.canAddSources && PEOPLE.some((x) => x !== who && roleFor(p, x)));
      if (can.canViewEvidence) {
        expect(view!.rows, label).toHaveLength(p.sources.length);
      } else {
        expect(view, label).toMatchObject({ rows: null, companies: null });
        for (const s of p.sources) expect(JSON.stringify(view), label).not.toContain(s.name);
      }
    }
  }
});

test('Onboarding as its owner sees it', () => {
  const view = sourcesFor(process('onboarding'), person('mei-lin'))!;
  expect(view.rows!.map((r) => [r.name, r.consent, r.status])).toEqual([
    ['HR–IT onboarding chat', 'Given by you and Raj Kumar', 'read'],
    ['Offer accepted: add to payroll', 'You agreed', 'read'],
    ['Onboarding SOP v3', 'Not needed: official document', 'read'],
    ['Sales manager voice note', 'Given by Arjun Rao', 'read'],
    ['IT ticket export', 'Waiting for Raj Kumar', 'on_hold'],
  ]);
  expect(view.companies).toEqual([{ id: 'techsupply', name: 'TechSupply', does: 'Delivers laptops' }]);
  expect(view.colleagues.map((c) => c.id)).not.toContain('priya-nair');
  expect(view.colleagues.map((c) => c.id)).not.toContain('mei-lin');
});

test('someone who is asked sees that source, and nothing about the others', () => {
  const onboarding = process('onboarding');
  const waiting: SourceRecord = source({
    name: 'Sales chat',
    consent: { type: 'people', people: [{ personId: 'ben-carter', answer: 'waiting', due: { date: '2026-12-25' } }] },
  });
  const record: ProcessRecord = { ...onboarding, sources: [...onboarding.sources, waiting] };
  const view = sourcesFor(record, person('ben-carter'))!;
  expect(view.asked).toEqual([{ id: 's', name: 'Sales chat', addedBy: 'Mei Lin', answer: 'waiting' }]);
  expect(view.rows).toBeNull();
  expect(homeFor(person('ben-carter'), [record]).tasks).toMatchObject([
    { kind: 'consent', title: 'Allow Sales chat to be used', href: '/p/onboarding/sources' },
  ]);
});

test('names several people, and says who said no', () => {
  const text = (consent: SourceRecord['consent']) =>
    sourcesFor({ ...process('onboarding'), sources: [source({ consent })] }, person('daniel-ong'))!.rows![0].consent;
  expect(text(asked('waiting', 'waiting'))).toBe('Waiting for Mei Lin and Raj Kumar');
  expect(text(asked('given', 'waiting'))).toBe('Waiting for Raj Kumar');
  expect(text(asked('given', 'refused'))).toBe('Raj Kumar said no');
  expect(text(asked('waiting', 'waiting', 'waiting'))).toBe('Waiting for Mei Lin, Raj Kumar and you');
  expect(text(asked('given', 'given', 'refused'))).toBe('You said no');
  expect(text({ type: 'outside' })).toBe('Waiting: say how they agreed');
  expect(text({ type: 'outside', note: 'x', recordedBy: 'mei-lin' })).toBe('Agreed, recorded by Mei Lin');
});

test('only whoever added it, or the owner, can remove it', () => {
  const record = { ...process('onboarding'), sources: [source({ addedBy: 'farah-aziz' }), source({ id: 't' })] };
  const removable = (id: string) => sourcesFor(record, person(id))!.rows!.map((r) => r.canRemove);
  expect(removable('mei-lin')).toEqual([true, true]);
  expect(removable('farah-aziz')).toEqual([true, false]);
  expect(removable('raj-kumar')).toEqual([false, false]);
});

test('the summary sent to browsers has counts only', () => {
  expect(JSON.stringify(summaryFor(process('onboarding'), person('mei-lin')))).not.toMatch(/ticket|TechSupply/i);
});
