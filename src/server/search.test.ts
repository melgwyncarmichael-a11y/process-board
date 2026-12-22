import { PEOPLE } from './sample-data';
import { searchFor } from './search';

const search = (id: string, query: string) => {
  const r = searchFor(PEOPLE.find((p) => p.id === id)!, query);
  return [r.processes.map((p) => p.name), r.steps.map((s) => s.name), r.people.map((p) => p.name)];
};
const PAYROLL_STEPS = ['Email salary file to payroll', 'Add to payroll'];

test.each<[string, string, string[], string[], string[]]>([
  ['mei-lin', 'PAYROLL ', ['Payroll changes'], PAYROLL_STEPS, ['Siti Rahman']],
  ['raj-kumar', 'payroll', [], PAYROLL_STEPS, ['Siti Rahman']],
  ['ben-carter', 'laptop', [], [], []],
  ['ben-carter', 'policy', [], ['Check against policy'], []],
  ['mei-lin', 'disciplinary', [], [], []],
  ['mei-lin', 'grace', [], [], []],
  ['daniel-ong', 'disciplinary', ['Disciplinary cases'], [], []],
  ['daniel-ong', 'grace', [], [], ['Grace Lim']],
  ['priya-nair', 'onboarding', ['Supplier onboarding'], [], []],
  ['mei-lin', '', [], [], []],
  ['mei-lin', '   ', [], [], []],
  ['mei-lin', 'a', [], [], []],
  ['mei-lin', '<b>', [], [], []],
  ['mei-lin', '(', [], [], []],
  ['mei-lin', '.*', [], [], []],
])('%s searching "%s"', (who, query, processes, steps, people) => {
  expect(search(who, query)).toEqual([processes, steps, people]);
});

test("a person's roles are only those on processes the viewer can see", () => {
  const daniel = searchFor(PEOPLE.find((p) => p.id === 'mei-lin')!, 'daniel').people[0];
  expect(daniel.on.map((r) => `${r.processName}: ${r.role}`)).toEqual([
    'Onboarding: approver',
    'Recruitment: approver',
    'Expense claims: approver',
  ]);
});

test('cuts a very long query', () => {
  expect(searchFor(PEOPLE[0], 'x'.repeat(500)).query).toHaveLength(100);
});

test('a step opens on the map, or on the process page for viewers, who see no drafts', () => {
  const first = (id: string, query: string) => searchFor(PEOPLE.find((p) => p.id === id)!, query).steps[0].href;
  expect(first('mei-lin', 'add to payroll')).toBe('/p/onboarding/draft?step=add-to-payroll#step');
  expect(first('ben-carter', 'policy')).toBe('/p/expense-claims');
});
