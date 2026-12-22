import { roleFor, summaryFor } from './access';
import { homeFor } from './home';
import { ACTIVITY, PEOPLE, PROCESSES, type ProcessRecord } from './sample-data';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const home = (id: string) => homeFor(person(id));
const tasks = (id: string) => home(id).tasks.map((t) => [t.kind, t.title, t.detail, t.due, t.blocking]);

test('Mei: the request that blocks someone comes first, then by date', () => {
  expect(tasks('mei-lin')).toEqual([
    ['access_request', 'Priya Nair (Finance) asks to view', 'Payroll changes', '20 Dec', true],
    ['answer', '2 questions from the AI, 1 push-back', 'Recruitment, draft 2', 'Tomorrow', false],
    ['consent', 'Allow your HR–IT chat to be used', 'Recruitment', 'This week', false],
  ]);
});

test.each([
  ['raj-kumar', [['consent', 'Allow the IT ticket export to be used', 'Onboarding', 'This week', false]]],
  ['siti-rahman', [['verify', "1 of your team's steps", 'Onboarding, version 1', 'Today', true]]],
  ['priya-nair', [['answer', '1 question from the AI', 'Supplier onboarding, draft 1', 'Tomorrow', false]]],
  ['daniel-ong', []],
  ['farah-aziz', []],
  ['ben-carter', []],
])('%s has the right tasks', (id, expected) => {
  expect(tasks(id)).toEqual(expected);
});

test.each([
  ['mei-lin', '3 things need you. 1 is blocking someone else.'],
  ['raj-kumar', '1 thing needs you.'],
  ['siti-rahman', '1 thing needs you. It is blocking someone else.'],
  ['daniel-ong', 'Nothing needs you.'],
])('%s is greeted with "%s"', (id, summary) => {
  expect(home(id).summary).toBe(summary);
});

test('tiles count only what the person can see', () => {
  expect(home('mei-lin').tiles).toEqual({ blocking: 1, yours: 3, verifiedThisMonth: 2, approved: 1 });
  expect(home('daniel-ong').tiles).toEqual({ blocking: 0, yours: 4, verifiedThisMonth: 3, approved: 2 });
});

test('the approver gets a task once every step is verified', () => {
  const records: ProcessRecord[] = PROCESSES.map((p) =>
    p.id === 'onboarding' ? { ...p, version: { ...p.version!, waitingOn: [] } } : p,
  );
  expect(homeFor(person('daniel-ong'), records).tasks).toMatchObject([
    { kind: 'approve', title: 'Version 1 is ready to approve', detail: 'Onboarding', blocking: true, href: '/p/onboarding' },
  ]);
  expect(homeFor(person('mei-lin'), records).tasks.map((t) => t.kind)).not.toContain('approve');
});

test('activity stays inside what each person can see', () => {
  const all = (id: string) => JSON.stringify(home(id).activity);
  expect(all('mei-lin')).not.toMatch(/Disciplinary|Grace/);
  expect(all('daniel-ong')).toMatch(/Grace Lim.*Disciplinary cases/);
  expect(all('mei-lin')).toContain('We also send a welcome pack');
  expect(all('ben-carter')).toContain('Arjun Rao');
  expect(all('ben-carter')).not.toMatch(/welcome pack|Plan first week/);
  expect(home('mei-lin').activity.map((a) => a.when)).toEqual(['10 min ago', '1 h ago', '3 h ago', 'Yesterday', '12 Dec']);
});

test('splits processes into yours and ones you can view', () => {
  expect(home('mei-lin').yours.map((p) => [p.name, p.status, p.role])).toEqual([
    ['Onboarding', 'Verified 3 of 4', 'owner'],
    ['Recruitment', 'Draft 2, 4 questions open', 'verifier'],
    ['Payroll changes', 'Adding sources', 'owner'],
  ]);
  expect(home('ben-carter').yours).toEqual([]);
  expect(home('ben-carter').canView.map((p) => [p.name, p.status])).toEqual([
    ['Onboarding', 'Verified 3 of 4'],
    ['Recruitment', 'Draft 2, 4 questions open'],
    ['Expense claims', 'Approved v2'],
  ]);
});

test('the sample data agrees with itself', () => {
  for (const p of PROCESSES) {
    const named = [...(p.questions ?? []).map((q) => ({ personId: q.forId })), ...(p.version?.waitingOn ?? []), ...(p.version?.verifications ?? [])];
    for (const { personId } of named) expect(roleFor(p, person(personId)), `${personId} on ${p.id}`).not.toBeNull();
    for (const { personId } of [...(p.version?.waitingOn ?? []), ...(p.version?.verifications ?? [])]) {
      expect(p.members.find((m) => m.personId === personId)?.laneIds, `${personId} on ${p.id}`).not.toHaveLength(0);
      expect(['verifier', 'owner']).toContain(roleFor(p, person(personId)));
    }
    for (const r of p.accessRequests ?? []) expect(roleFor(p, person(r.personId))).toBeNull();
  }
  for (const a of ACTIVITY) expect(PROCESSES.some((p) => p.id === a.processId)).toBe(true);
  const onboarding = PROCESSES[0];
  const sent = [...onboarding.version!.verifications, ...onboarding.version!.waitingOn];
  expect(sent.reduce((sum, v) => sum + v.steps, 0)).toBe(onboarding.draft!.steps.length);
});

test('a summary carries counts, not who is behind them', () => {
  const summary = summaryFor(PROCESSES[0], person('ben-carter'));
  expect(summary).toMatchObject({
    draft: { number: 3, openQuestions: 0 },
    version: { number: 1, status: 'in_review', verified: 3, verifiers: 4 },
  });
  expect(JSON.stringify(summary)).not.toMatch(/waitingOn|verifications|steps|siti/);
});
