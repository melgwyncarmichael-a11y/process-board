import type { NewProcess } from '@/lib/new-process';
import { summaryFor } from './access';
import { areasFor } from './areas';
import { checkNewProcess, cleanName, idFor, readForm, recordFor } from './new-process';
import { PEOPLE, PROCESSES } from './sample-data';

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const raj = person('raj-kumar');
const good: NewProcess = {
  name: 'Laptop repairs',
  area: 'Hire to retire',
  level: 'team',
  teams: ['IT', 'HR'],
  approverId: 'daniel-ong',
  groupId: '',
};
const check = (change: Partial<NewProcess>) => checkNewProcess({ ...good, ...change }, raj, PROCESSES);

test('a complete form has no errors, with or without an approver', () => {
  expect(check({})).toEqual({});
  expect(check({ approverId: '' })).toEqual({});
  expect(check({ level: 'open', teams: [] })).toEqual({});
  expect(check({ name: '🎉' })).toEqual({});
  expect(check({ name: 'x'.repeat(80) })).toEqual({});
});

test.each<[Partial<NewProcess>, object]>([
  [{ name: '' }, { name: 'Enter a name, such as "Leaver checklist".' }],
  [{ name: '\u200b\u200b' }, { name: 'Enter a name, such as "Leaver checklist".' }],
  [{ name: 'x'.repeat(81) }, { name: 'Use 80 characters or fewer.' }],
  [{ name: 'On\u200Bboarding' }, { name: 'There is already a process called Onboarding. Choose another name.' }],
  [{ name: 'ONBOARDING' }, { name: 'There is already a process called Onboarding. Choose another name.' }],
  [{ area: '' }, { area: 'Choose a process area.' }],
  [{ area: 'Made up' }, { area: 'Choose a process area.' }],
  [{ level: '' }, { level: 'Choose who can see it.' }],
  [{ teams: [] }, { teams: 'Choose at least one team.' }],
  [{ teams: ['IT', 'Made up'] }, { teams: 'Choose teams from the list.' }],
  [{ approverId: 'nobody' }, { approverId: 'Choose an approver from the list.' }],
  [{ approverId: 'raj-kumar' }, { approverId: "You can't approve your own process. Choose someone else." }],
])('%o is explained', (change, errors) => {
  expect(check(change)).toEqual(errors);
});

test('cleans names without changing what people mean', () => {
  expect(cleanName('  Laptop \n\t repairs ')).toBe('Laptop repairs');
  expect(cleanName('abc\u202Egnp')).toBe('abcgnp');
  expect(cleanName('Café <b>')).toBe('Café <b>');
});

test('a group must be one this person can see, in the same area', () => {
  const groups = [{ id: 'g', name: 'Laptops', area: 'Hire to retire' }];
  const errorsFor = (change: Partial<NewProcess>) => checkNewProcess({ ...good, ...change }, raj, PROCESSES, groups);
  expect(errorsFor({ groupId: 'g' })).toEqual({});
  for (const groupId of ['people-cases-sample', 'nope']) {
    expect(errorsFor({ groupId })).toEqual({ groupId: 'Choose a group from the list.' });
  }
  expect(errorsFor({ groupId: 'g', area: 'Procure to pay' })).toEqual({
    groupId: 'That group is in Hire to retire. Choose that area, or another group.',
  });
  expect(errorsFor({ groupId: 'g', area: '' })).toEqual({ area: 'Choose a process area.' });
  expect(recordFor({ ...good, groupId: 'g' }, raj, PROCESSES).groupId).toBe('g');
  expect(recordFor(good, raj, PROCESSES)).not.toHaveProperty('groupId');
});

test('IDs are safe in an address and never clash', () => {
  expect(idFor('Leaver checklist', PROCESSES)).toBe('leaver-checklist');
  expect(idFor('Onboarding!', PROCESSES)).toBe('onboarding-2');
  expect(idFor('🎉', PROCESSES)).toBe('process');
  expect(idFor('<b>hi</b>', PROCESSES)).toBe('b-hi-b');
  expect(idFor('Café', PROCESSES)).toBe('cafe');
});

test('reads only the fields it knows, whatever is posted', () => {
  const form = new FormData();
  form.set('name', ' Laptop  repairs ');
  form.set('area', new File(['x'], 'x.txt'));
  form.set('level', 'secret');
  form.append('teams', 'IT');
  form.append('teams', 'IT');
  form.set('owner', 'daniel-ong');
  expect(readForm(form)).toEqual({ name: 'Laptop repairs', area: '', level: '', teams: ['IT'], approverId: '', groupId: '' });
});

test('the creator owns it, and others get only what the access level allows', () => {
  const record = recordFor(good, raj, PROCESSES);
  expect(summaryFor(record, raj)).toMatchObject({
    access: 'granted',
    role: 'owner',
    owner: 'Raj Kumar',
    approver: 'Daniel Ong',
    sources: { read: 0, ready: 0, transcribing: 0, onHold: 0 },
  });
  expect(summaryFor(record, person('daniel-ong'))).toMatchObject({ role: 'approver' });
  expect(summaryFor(record, person('mei-lin'))).toMatchObject({ role: 'viewer' });
  expect(summaryFor(record, person('priya-nair')).access).toBe('none');

  const restricted = recordFor({ ...good, level: 'restricted', approverId: '' }, raj, PROCESSES);
  expect(restricted.teams).toEqual([]);
  for (const p of PEOPLE.filter((x) => x !== raj)) expect(summaryFor(restricted, p).access, p.id).toBe('none');
});

test('an area never claims more open processes than planned', () => {
  const many = Array.from({ length: 6 }, (_, i) => recordFor({ ...good, name: `Extra ${i}` }, raj, []));
  expect(areasFor(raj, many).cards[0]).toMatchObject({ open: 6, planned: 6 });
});
