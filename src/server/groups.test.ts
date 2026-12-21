import { roleFor, summaryFor } from './access';
import { groupFor, groupsFor } from './groups';
import { GROUPS, PEOPLE, PROCESSES } from './sample-data';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const names = (id: string) => groupsFor(person(id), GROUPS, PROCESSES).map((g) => g.name);

test('a group shows exactly to its creator and people who can open something in it', () => {
  for (const p of PEOPLE) {
    const expected = GROUPS.filter(
      (g) => g.creatorId === p.id || PROCESSES.some((r) => r.groupId === g.id && roleFor(r, p)),
    );
    expect(names(p.id).sort(), p.id).toEqual(expected.map((g) => g.name).sort());
    for (const g of GROUPS) expect(Boolean(groupFor(p, g.id, GROUPS, PROCESSES)), p.id).toBe(expected.includes(g));
  }
  expect(names('mei-lin')).toEqual(['New starters']);
  expect(names('daniel-ong')).toEqual(['New starters', 'People cases']);
  expect(names('priya-nair')).toEqual([]);
});

test('Mei sees both processes in her group', () => {
  const group = groupFor(person('mei-lin'), 'new-starters-sample', GROUPS, PROCESSES)!;
  expect(group).toMatchObject({ name: 'New starters', area: 'Hire to retire', creator: 'Mei Lin', canManage: true });
  expect(group.summary).toBe('2 processes you can open · 1 adding sources · 1 being verified');
  expect(group.rows.map((r) => r.name).sort()).toEqual(['Onboarding', 'Payroll changes']);
  expect(group.tasks.length).toBeGreaterThan(0);
  expect(group.tasks.some((t) => t.detail.includes('Recruitment'))).toBe(false);
  expect(group.choices).toEqual([
    { id: 'onboarding', name: 'Onboarding', inGroup: true },
    { id: 'payroll-changes', name: 'Payroll changes', inGroup: true },
  ]);
});

test('Raj sees the group, with no sign of what he cannot open', () => {
  const group = groupFor(person('raj-kumar'), 'new-starters-sample', GROUPS, PROCESSES)!;
  expect(group).toMatchObject({ canManage: false, summary: '1 process you can open · 1 being verified', choices: [] });
  expect(JSON.stringify(group)).not.toMatch(/payroll changes/i);
  expect(groupsFor(person('raj-kumar'), GROUPS, PROCESSES)[0].open).toBe(1);
});

test('a hidden group and a made-up one look the same', () => {
  for (const id of ['people-cases-sample', 'nope', '__proto__', '']) {
    expect(groupFor(person('mei-lin'), id, GROUPS, PROCESSES)).toBeNull();
  }
});

test('groups never change who can do what', () => {
  for (const p of PEOPLE) {
    for (const { groupId, ...record } of PROCESSES) {
      expect(roleFor({ ...record, groupId }, p)).toBe(roleFor(record, p));
    }
  }
});

test('a process names its group only to people who can open the process', () => {
  const record = PROCESSES.find((p) => p.id === 'disciplinary-cases')!;
  expect(summaryFor(record, person('daniel-ong'), GROUPS)).toMatchObject({ group: { name: 'People cases' } });
  expect(summaryFor(record, person('mei-lin'), GROUPS)).toEqual({ access: 'none', id: record.id, name: record.name });
});

test('sample groups hold only processes from their own area', () => {
  for (const g of GROUPS) {
    const inside = PROCESSES.filter((p) => p.groupId === g.id);
    expect(inside.length).toBeGreaterThan(0);
    for (const p of inside) expect(p.area).toBe(g.area);
  }
});
