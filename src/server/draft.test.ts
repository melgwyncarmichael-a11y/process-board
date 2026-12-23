import { LABELS } from '@/lib/privacy';
import { roleFor } from './access';
import { draftFor } from './draft';
import { PEOPLE, PROCESSES, type ProcessRecord, type SourceRecord } from './sample-data';
import { searchFor } from './search';
import { sourcesFor } from './sources';

const named = PROCESSES.filter((p) => p.draft);

test('only people with a role above viewer get a draft, on every process', () => {
  for (const p of PROCESSES) {
    for (const who of PEOPLE) {
      const role = roleFor(p, who);
      const view = draftFor(p, who);
      const label = `${who.id} on ${p.id}`;
      if (!role) expect(view, label).toBeNull();
      else if (role === 'viewer') expect(view, label).toEqual({ canSee: false });
      else expect(view, label).toMatchObject({ canSee: true, draft: p.draft ? { number: p.draft.number } : null });

      const found = p.draft
        ? searchFor(who, p.draft.steps[0].name).steps.filter((s) => s.processId === p.id)
        : [];
      const mayFind = role && (role !== 'viewer' || p.version?.status === 'approved');
      expect(found.length > 0, `search: ${label}`).toBe(Boolean(p.draft && mayFind));
    }
  }
});

test('the sample drafts add up', () => {
  expect(named).toHaveLength(5);
  for (const { id, draft, version, companies = [], members } of named) {
    const { rows, steps, arrows } = draft!;
    const stepIds = steps.map((s) => s.id);
    expect(new Set(stepIds).size, id).toBe(steps.length);
    for (const row of rows) expect(steps.some((s) => s.rowId === row.id), `${id} ${row.id}`).toBe(true);
    for (const s of steps) expect(rows.map((r) => r.id), id).toContain(s.rowId);
    for (const a of arrows) expect(stepIds, id).toEqual(expect.arrayContaining([a.from, a.to]));
    for (const m of members) for (const lane of m.laneIds ?? []) expect(rows.map((r) => r.id), id).toContain(lane);
    expect(rows.filter((r) => r.outside).map((r) => r.id), id).toEqual(companies.map((c) => c.id));
    if (version) {
      const counted = [...version.verifications, ...version.waitingOn].reduce((sum, v) => sum + v.steps, 0);
      expect(counted, id).toBe(steps.length);
    }
  }
});

test('marks the steps the AI asks about', () => {
  const view = draftFor(PROCESSES.find((p) => p.id === 'recruitment')!, PEOPLE.find((p) => p.id === 'farah-aziz')!);
  if (!view?.canSee || !view.draft) throw new Error('no draft');
  expect(view.draft.steps.filter((s) => s.hasQuestion).map((s) => s.name)).toEqual([
    'Agree the role and budget',
    'Check the shortlist',
    'Interview and score',
    'Make the offer',
  ]);
  expect(JSON.stringify(view)).not.toMatch(/mei-lin|arjun/);
});

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const onboarding = PROCESSES[0];
/** Onboarding with some of its sources changed, or taken out with null. */
const having = (changes: Record<string, ((s: SourceRecord) => SourceRecord) | null>): ProcessRecord => ({
  ...onboarding,
  sources: onboarding.sources.flatMap((s) => (s.id in changes ? (changes[s.id] ? [changes[s.id]!(s)] : []) : [s])),
});
const stepsOf = (record: ProcessRecord, who = 'mei-lin') => {
  const view = draftFor(record, person(who));
  if (!view?.canSee || !view.draft) throw new Error('no draft');
  return view.draft.steps;
};
const step = (record: ProcessRecord, id: string) => stepsOf(record).find((s) => s.id === id)!;
const saying = (personId: string, answer: 'waiting' | 'refused') => (s: SourceRecord): SourceRecord =>
  s.consent.type !== 'people'
    ? s
    : { ...s, consent: { type: 'people', people: s.consent.people.map((p) => (p.personId === personId ? { ...p, answer } : p)) } };
const none = {
  level: 'none',
  why: 'Nothing it came from can be used now. Add a source, or ask someone who knows this step to check it.',
};

test('every sample step has evidence from a source a draft read', () => {
  let count = 0;
  for (const p of named) {
    for (const s of p.draft!.steps) {
      count++;
      const label = `${p.id} ${s.id}`;
      expect(s.evidence.length, label).toBeGreaterThanOrEqual(1);
      expect(s.evidence.length, label).toBeLessThanOrEqual(3);
      for (const { sourceId, quote } of s.evidence) {
        const source = p.sources.find((x) => x.id === sourceId)!;
        expect(source.used, label).toBe(true);
        expect(quote.map((q) => (typeof q === 'string' ? q : q.label)).join('').length, label).toBeLessThanOrEqual(200);
        for (const part of quote) {
          if (typeof part === 'string') expect(part, label).not.toMatch(/\d{5,}|@|\$|[{}]/);
          else expect(source.found!.map((f) => f.hides), label).toContain(LABELS[part.label]);
        }
      }
    }
    // To begin with nothing is lost, and only the AI's own doubts are marked.
    const owner = p.members.find((m) => m.role === 'owner')!.personId;
    for (const s of stepsOf(p, owner)) {
      const doubt = p.draft!.steps.find((x) => x.id === s.id)!.doubt;
      expect(s.evidence.every((e) => e.state === 'shown')).toBe(true);
      expect(s.confidence).toEqual(doubt ? { level: 'low', why: doubt } : { level: 'normal' });
    }
  }
  expect(count).toBe(28);
});

test('a quote says where and when, with a label for anything hidden', () => {
  expect(step(onboarding, 'ask-it-laptop').evidence).toEqual([
    {
      state: 'shown',
      sourceId: 's1',
      source: 'HR–IT onboarding chat',
      at: '2 Dec, 09:14',
      quote: ['Hi Raj, new joiner ', { label: 'NAME', visible: false }, ' starts Monday, sales team. Laptop pls'],
    },
  ]);
  // Someone let the AI see names, and everyone agreed.
  const shown = having({
    s1: (s) => ({
      ...s,
      visible: [{ id: 'v', what: 'names', by: 'mei-lin', reason: 'x' }],
      consent: { type: 'people', people: ['mei-lin', 'raj-kumar'].map((personId) => ({ personId, answer: 'given', covers: ['names'] })) },
    }),
  });
  expect(JSON.stringify(step(shown, 'ask-it-laptop').evidence)).toContain('{"label":"NAME","visible":true}');
});

test.each(['waiting', 'refused'] as const)('%s: the words go from every step, and nobody is named', (answer) => {
  const record = having({ s1: saying('raj-kumar', answer) });
  // Two quotes from the one chat count as one source.
  expect(onboarding.draft!.steps.find((s) => s.id === 'chase-role')!.evidence).toHaveLength(2);
  expect(step(record, 'chase-role')).toMatchObject({
    evidence: [{ state: 'not_usable', sourceId: 's1', source: 'HR–IT onboarding chat' }],
    confidence: none,
  });
  for (const who of ['mei-lin', 'raj-kumar', 'farah-aziz']) {
    const view = draftFor(record, person(who))!;
    expect(JSON.stringify(view)).not.toMatch(/Laptop pls|Which role|TechSupply says/);
    // His own answer on another step names him. Nothing about the source does.
    const about = view.canSee && view.draft && [view.limits, view.draft.steps.map((s) => [s.evidence, s.confidence])];
    expect(JSON.stringify(about)).not.toContain('Raj Kumar');
  }
});

test('letting the AI see more takes the words away until everyone agrees', () => {
  const record = having({ s1: (s) => ({ ...s, visible: [{ id: 'v', what: 'contact', by: 'mei-lin', reason: 'x' }] }) });
  expect(step(record, 'chase-role').confidence.level).toBe('none');
});

test('some evidence left: low confidence, with what is lost at the end', () => {
  const record = having({ s4: saying('arjun-rao', 'refused') });
  expect(step(record, 'offer-signed')).toMatchObject({
    evidence: [{ state: 'shown', sourceId: 's2' }, { state: 'not_usable', sourceId: 's4' }],
    confidence: { level: 'low', why: "1 of its 2 sources can't be used now." },
  });
  // The AI's own doubt comes after.
  const both: ProcessRecord = {
    ...record,
    draft: { ...record.draft!, steps: record.draft!.steps.map((s) => ({ ...s, doubt: 'Ask someone.' })) },
  };
  expect(step(both, 'offer-signed').confidence).toEqual({ level: 'low', why: "1 of its 2 sources can't be used now. Ask someone." });
});

test('a removed source is not named, even where the AI had doubts', () => {
  const record = having({ s4: null });
  expect(step(record, 'plan-first-week')).toMatchObject({ evidence: [{ state: 'removed' }], confidence: none });
  expect(JSON.stringify(draftFor(record, person('mei-lin')))).not.toMatch(/voice note|"s4"/i);
});

test('Sources knows how many steps use each source', () => {
  const rows = sourcesFor(onboarding, person('mei-lin'))!.rows!;
  expect(rows.map((r) => r.usedInSteps)).toEqual([4, 3, 0, 2, 0]);
});
