import { roleFor } from './access';
import { draftFor } from './draft';
import { PEOPLE, PROCESSES } from './sample-data';
import { searchFor } from './search';

const named = PROCESSES.filter((p) => p.draft);

test('only people with a role above viewer get a draft, on every process', () => {
  for (const p of PROCESSES) {
    for (const who of PEOPLE) {
      const role = roleFor(p, who);
      const view = draftFor(p, who);
      const label = `${who.id} on ${p.id}`;
      if (!role) expect(view, label).toBeNull();
      else if (role === 'viewer') expect(view, label).toEqual({ canSee: false });
      else expect(view, label).toEqual({ canSee: true, draft: p.draft ? expect.objectContaining({ number: p.draft.number }) : null });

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
  for (const { id, draft, questionsFor = [], version, companies = [], members } of named) {
    const { rows, steps, arrows } = draft!;
    const stepIds = steps.map((s) => s.id);
    expect(new Set(stepIds).size, id).toBe(steps.length);
    for (const row of rows) expect(steps.some((s) => s.rowId === row.id), `${id} ${row.id}`).toBe(true);
    for (const s of steps) expect(rows.map((r) => r.id), id).toContain(s.rowId);
    for (const a of arrows) expect(stepIds, id).toEqual(expect.arrayContaining([a.from, a.to]));
    for (const q of questionsFor) {
      expect(q.stepIds, id).toHaveLength(q.count);
      expect(stepIds, id).toEqual(expect.arrayContaining(q.stepIds));
    }
    for (const m of members) for (const lane of m.laneIds ?? []) expect(rows.map((r) => r.id), id).toContain(lane);
    expect(rows.filter((r) => r.outside).map((r) => r.id), id).toEqual(companies.map((c) => c.id));
    if (version) {
      const counted = [...version.verifications, ...version.waitingOn].reduce((sum, v) => sum + v.steps, 0);
      expect(counted, id).toBe(steps.length);
    }
  }
});

test('marks the steps the AI asks about, without saying who was asked', () => {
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
