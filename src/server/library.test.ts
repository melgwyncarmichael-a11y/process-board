import { libraryFor } from './library';
import { ACTIVITY, PEOPLE, PROCESSES } from './sample-data';

const library = (id: string, raw: { show?: string; area?: string; q?: string } = {}) =>
  libraryFor(PEOPLE.find((p) => p.id === id)!, raw);
const names = (...args: Parameters<typeof library>) => library(...args).rows.map((r) => r.name);

const ON = 'Onboarding';
const RE = 'Recruitment';
const PA = 'Payroll changes';
const EX = 'Expense claims';
const SU = 'Supplier onboarding';
const DI = 'Disciplinary cases';

test.each([
  ['mei-lin', [ON, RE, PA, EX, SU], [DI], 3, 1, 1],
  ['raj-kumar', [ON, EX], [DI, PA, RE, SU], 1, 0, 1],
  ['siti-rahman', [ON, EX], [DI, PA, RE, SU], 2, 1, 1],
  ['daniel-ong', [ON, RE, DI, EX], [PA, SU], 4, 0, 2],
  ['farah-aziz', [ON, RE, EX], [DI, PA, SU], 2, 0, 1],
  ['ben-carter', [ON, RE, EX], [DI, PA, SU], 0, 0, 1],
  ['priya-nair', [EX, SU], [DI, ON, PA, RE], 2, 1, 1],
])('%s sees the right rows and counts', (id, full, nameOnly, yours, review, approved) => {
  const { rows, counts } = library(id);
  expect(rows.filter((r) => r.access === 'granted').map((r) => r.name)).toEqual(full);
  expect(rows.map((r) => r.name)).toEqual([...full, ...nameOnly]);
  expect(counts).toEqual({ all: 6, yours, review, approved, restricted: 2 });
});

test('every count equals the rows behind it, with and without other filters', () => {
  for (const person of PEOPLE) {
    for (const other of [{}, { q: 'on' }, { area: 'Hire to retire' }, { q: 'pay', area: 'Hire to retire' }]) {
      const { counts } = library(person.id, other);
      for (const [show, count] of Object.entries(counts)) {
        expect(library(person.id, { ...other, show }).rows, `${person.id} ${show}`).toHaveLength(count);
      }
    }
  }
});

test('a name-only row carries its name and access level, and nothing else', () => {
  expect(library('mei-lin').rows.at(-1)).toEqual({
    access: 'none',
    id: 'disciplinary-cases',
    name: DI,
    level: 'restricted',
  });
  expect(library('raj-kumar').rows.find((r) => r.name === RE)).toEqual({
    access: 'none',
    id: 'recruitment',
    name: RE,
    level: 'team',
  });
});

test('a full row says where the process is and who can see it', () => {
  const rows = library('mei-lin').rows.flatMap((r) =>
    r.access === 'granted' ? [[r.name, r.stage.kind, r.stage.label, r.seenBy, r.role, r.owner, r.updated]] : [],
  );
  expect(rows).toEqual([
    [ON, 'verify', 'Verify · v1', 'Team: HR, IT, Payroll, Managers', 'owner', 'Mei Lin', 'Today'],
    [RE, 'draft', 'Draft 2', 'Team: HR, Talent, Managers', 'verifier', 'Arjun Rao', 'Today'],
    [PA, 'sources', 'Sources', 'Restricted', 'owner', 'Mei Lin', '16 Dec'],
    [EX, 'approved', 'Approved · v2', 'Open to all staff', 'viewer', 'Tan Wei Ling', '12 Dec'],
    [SU, 'draft', 'Draft 1', 'Team: Finance, Procurement', 'viewer', 'Omar Hassan', '10 Dec'],
  ]);
});

test.each<[string, { show?: string; area?: string; q?: string }, string[]]>([
  ['mei-lin', { area: 'Hire to retire' }, [ON, RE, PA]],
  ['mei-lin', { q: ' ARJUN ' }, [RE]],
  ['mei-lin', { q: 'raj' }, []],
  ['mei-lin', { q: 'laptop' }, [ON]],
  ['mei-lin', { q: 'cases' }, [DI]],
  ['mei-lin', { show: 'yours', area: 'Hire to retire' }, [ON, RE, PA]],
  ['mei-lin', { show: 'yours', area: 'Hire to retire', q: 'changes' }, [PA]],
  ['ben-carter', { q: 'laptop' }, []],
  ['ben-carter', { q: 'policy' }, [EX]],
])('%s filtering by %o', (id, raw, expected) => {
  expect(names(id, raw)).toEqual(expected);
});

test('hidden details behave like words that match nothing', () => {
  const blank = (q: string) => ({ ...library('mei-lin', { q }), filters: null });
  expect(blank('daniel')).toEqual(blank('zzzz'));
  expect(blank('grace')).toEqual(blank('zzzz'));

  const priya = library('priya-nair');
  expect(priya.areas).toEqual(['Procure to pay', 'Record to report']);
  expect(library('priya-nair', { area: 'Hire to retire' })).toEqual(library('priya-nair', { area: 'Made up' }));
  expect(library('priya-nair', { area: 'Hire to retire' })).toEqual(priya);
});

test('unknown filters fall back to the full list', () => {
  for (const show of ['nope', '', 'toString', '__proto__']) expect(library('mei-lin', { show })).toEqual(library('mei-lin'));
  expect(library('mei-lin', { q: 'x'.repeat(500) }).filters.query).toHaveLength(100);
});

test('no process was updated before its latest activity or verification', () => {
  for (const p of PROCESSES) {
    const times = [
      ...ACTIVITY.filter((a) => a.processId === p.id).map((a) => a.at),
      ...(p.version?.verifications ?? []).map((v) => v.at),
    ];
    for (const at of times) expect(Date.parse(p.updatedAt), p.id).toBeGreaterThanOrEqual(Date.parse(at));
  }
});
