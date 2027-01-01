import { LABELS } from '@/lib/privacy';
import type { Answer } from '@/lib/sources';
import { capabilitiesFor, roleFor, summaryFor } from './access';
import { homeFor } from './home';
import { PEOPLE, PROCESSES, type ProcessRecord, type SourceRecord } from './sample-data';
import { countsOf, statusOf } from './source-status';
import { canRemoveSource, sourcesFor } from './sources';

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
        expect(view!.rows!.every((r) => r.canManage === canRemoveSource(p, p.sources.find((s) => s.id === r.id)!, who))).toBe(true);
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
  expect(view.asked).toEqual([
    {
      id: 's',
      name: 'Sales chat',
      addedBy: 'Mei Lin',
      answer: 'waiting',
      before: false,
      shows: [],
      hidden:
        'names of new joiners and outside people; salary, ID and bank details; phone numbers and email addresses',
      visible: '',
    },
  ]);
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
  const removable = (id: string) => sourcesFor(record, person(id))!.rows!.map((r) => r.canManage);
  expect(removable('mei-lin')).toEqual([true, true]);
  expect(removable('farah-aziz')).toEqual([true, false]);
  expect(removable('raj-kumar')).toEqual([false, false]);
});

test('the summary sent to browsers has counts only', () => {
  expect(JSON.stringify(summaryFor(process('onboarding'), person('mei-lin')))).not.toMatch(/ticket|TechSupply/i);
});

test('everything is hidden to start with, and nothing real sits behind a label', () => {
  for (const p of PROCESSES) {
    for (const s of p.sources) {
      expect(s.visible, `${p.id} ${s.name}`).toBeUndefined();
      if (s.used) expect(s.found, `${p.id} ${s.name}`).toBeDefined();
      for (const part of (s.excerpt ?? []).flat()) {
        if (typeof part === 'string') expect(part).not.toMatch(/\d{5,}|@|\$|[{}]/);
        else expect(Object.keys(part)).toEqual(['label']);
      }
      // Whatever a preview shows as hidden was also found.
      const hides = (s.excerpt ?? []).flat().flatMap((x) => (typeof x === 'string' ? [] : [LABELS[x.label]]));
      for (const h of hides) expect(s.found!.map((f) => f.hides), `${p.id} ${s.name}`).toContain(h);
    }
  }
});

test('says in words what was found, and what the AI can see', () => {
  const words = (id: string, processId = 'onboarding') =>
    sourcesFor(PROCESSES.find((p) => p.id === processId)!, person('mei-lin'))!.rows!.find((r) => r.id === id)!.personal;
  expect(['s1', 's2', 's3', 's4', 's5'].map((id) => words(id))).toEqual([
    { hidden: '1 name and 3 phone numbers hidden' },
    { hidden: 'Salary and bank details hidden' },
    { hidden: 'None found' },
    { hidden: '1 name hidden' },
    { hidden: 'Not read yet' },
  ]);
  expect(words('s2', 'payroll-changes')).toEqual({ hidden: 'Checked after transcript' });
  const of = (rest: Partial<SourceRecord>) =>
    sourcesFor({ ...process('onboarding'), sources: [source(rest)] }, person('mei-lin'))!.rows![0].personal;
  const visible = [{ id: 'v', what: 'contact' as const, by: 'mei-lin', reason: 'x' }];
  const chat = process('onboarding').sources[0];
  expect(of({})).toEqual({ hidden: 'Not checked yet' });
  expect(of({ visible })).toEqual({
    hidden: 'Not checked yet',
    visible: 'Phone numbers and email addresses visible to the AI',
  });
  expect(of({ found: chat.found, visible })).toEqual({
    hidden: '1 name hidden',
    visible: '3 phone numbers visible to the AI',
  });
});

test.each(['waiting', 'refused'] as const)('%s: the words in the preview are not sent', (answer) => {
  const onboarding = PROCESSES[0];
  const [chat, ...rest] = onboarding.sources;
  const people = [{ personId: 'mei-lin', answer: 'given' as const }, { personId: 'raj-kumar', answer }];
  const record = { ...onboarding, sources: [{ ...chat, consent: { type: 'people' as const, people } }, ...rest] };
  for (const id of ['mei-lin', 'raj-kumar', 'farah-aziz']) {
    const view = sourcesFor(record, PEOPLE.find((p) => p.id === id)!)!;
    expect(view.rows![0].preview).toBeUndefined();
    expect(view.rows![1].preview).toBeDefined();
    expect(JSON.stringify(view)).not.toContain('Need role to set access');
  }
});
