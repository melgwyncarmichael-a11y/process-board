import { areasFor } from './areas';
import { homeFor } from './home';
import { libraryFor } from './library';
import { AREAS, PEOPLE, PROCESSES } from './sample-data';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const areas = (id: string) => areasFor(person(id));
const status = (id: string, name: string) => areas(id).cards.find((c) => c.name === name)!.status;

test.each([
  ['mei-lin', [3, 0, 1, 1], 5, 1, 3],
  ['raj-kumar', [1, 0, 0, 1], 2, 1, 1],
  ['siti-rahman', [1, 0, 0, 1], 2, 1, 1],
  ['daniel-ong', [3, 0, 0, 1], 4, 2, 0],
  ['farah-aziz', [2, 0, 0, 1], 3, 1, 0],
  ['ben-carter', [2, 0, 0, 1], 3, 1, 0],
  ['priya-nair', [0, 0, 1, 1], 2, 1, 1],
])('%s sees the right numbers', (id, open, total, approved, tasks) => {
  const data = areas(id);
  expect(data.company).toBe('Harbourline Services');
  expect(data.cards.map((c) => [c.name, c.planned])).toEqual([
    ['Hire to retire', 5],
    ['Order to cash', 5],
    ['Procure to pay', 5],
    ['Record to report', 4],
  ]);
  expect(data.cards.map((c) => c.open)).toEqual(open);
  expect(data.rows).toHaveLength(total);
  expect(data.summary).toBe(`4 process areas · ${total} processes you can open · ${approved} approved`);
  expect(data.tasks).toHaveLength(tasks);
});

test('a card says how far its processes are', () => {
  expect(status('mei-lin', 'Hire to retire')).toBe('1 adding sources, 1 draft, 1 being verified');
  expect(status('daniel-ong', 'Hire to retire')).toBe('1 draft, 1 being verified, 1 approved');
  const twoDrafts = PROCESSES.filter((p) => p.version === undefined && p.draft).map((p) => ({
    ...p,
    area: 'Hire to retire',
  }));
  expect(areasFor(person('mei-lin'), twoDrafts).cards[0].status).toBe('2 drafts');
  expect(areasFor(person('raj-kumar'), [PROCESSES[0]]).summary).toBe(
    '4 process areas · 1 process you can open · 0 approved',
  );
});

test('rows carry sources and questions, newest first', () => {
  expect(areas('mei-lin').rows.map((r) => [r.name, r.sources, r.openQuestions])).toEqual([
    ['Onboarding', 5, 0],
    ['Recruitment', 10, 4],
    ['Payroll changes', 3, null],
    ['Expense claims', 6, 0],
    ['Supplier onboarding', 3, 2],
  ]);
});

test('an area with only hidden processes looks the same as an empty one', () => {
  const [hidden, empty] = areas('priya-nair').cards;
  expect(hidden).toEqual({ ...empty, name: 'Hire to retire' });
  expect(empty.status).toBe('Nothing you can open yet');
});

test('agrees with Home and the library for everyone', () => {
  for (const p of PEOPLE) {
    const { cards, tasks } = areasFor(p);
    expect(tasks, p.id).toEqual(homeFor(p).tasks);
    const full = libraryFor(p, {}).rows.filter((r) => r.access === 'granted');
    for (const c of cards) expect(full.filter((r) => r.area === c.name), `${p.id} ${c.name}`).toHaveLength(c.open);
  }
});

test('with no processes, there is nothing to open', () => {
  const data = areasFor(person('mei-lin'), []);
  expect(data.cards.every((c) => c.open === 0)).toBe(true);
  expect(data.rows).toEqual([]);
  expect(data.tasks).toEqual([]);
});

test('every process belongs to an area with room for it', () => {
  for (const p of PROCESSES) expect(AREAS.map((a) => a.name)).toContain(p.area);
  for (const a of AREAS) expect(PROCESSES.filter((p) => p.area === a.name).length).toBeLessThanOrEqual(a.planned);
});
