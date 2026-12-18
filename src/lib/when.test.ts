import { agoLabel, dueLabel } from './when';

const now = new Date('2026-12-18T09:30:00+08:00');

test.each([
  [{ date: '2026-12-17' }, 'Overdue'],
  [{ date: '2026-12-18' }, 'Today'],
  [{ date: '2026-12-19' }, 'Tomorrow'],
  [{ date: '2026-12-20' }, '20 Dec'],
  [{ date: '2026-12-20', by: 'week' as const }, 'This week'],
  [{ date: '2026-12-17', by: 'week' as const }, 'Overdue'],
  [{ date: '2027-01-02' }, '2 Jan'],
])('due %o reads %s', (due, label) => {
  expect(dueLabel(due, now)).toBe(label);
});

test.each([
  ['2026-12-18T09:29:50+08:00', '1 min ago'],
  ['2026-12-18T09:20:00+08:00', '10 min ago'],
  ['2026-12-18T08:30:00+08:00', '1 h ago'],
  ['2026-12-18T06:30:00+08:00', '3 h ago'],
  ['2026-12-17T23:50:00+08:00', 'Yesterday'],
  ['2026-12-17T10:00:00+08:00', 'Yesterday'],
  ['2026-12-12T10:00:00+08:00', '12 Dec'],
])('%s reads %s', (at, label) => {
  expect(agoLabel(at, now)).toBe(label);
});
