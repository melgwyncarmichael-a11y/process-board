import { type PlainDraft, changeTags, changesBetween } from './changes';
import type { Arrow } from './map';

const ROWS = [
  { id: 'hr', name: 'HR', outside: false },
  { id: 'it', name: 'IT', outside: false },
  { id: 'shop', name: 'LaptopShop', outside: true },
];
type Line = [from: string, to: string, wait?: string, waitDays?: number];
/** 'a' is a step called A, done by HR. 'a@it' is done by IT, and 'a@it=New name' is called something else. */
const draft = (steps: string[], lines: Line[], rows = ROWS): PlainDraft => ({
  number: 1,
  rows,
  steps: steps.map((s) => {
    const [, id, rowId = 'hr', name = id.toUpperCase()] = /^(\w+)(?:@(\w+))?(?:=(.+))?$/.exec(s)!;
    return { id, rowId, name };
  }),
  arrows: lines.map(([from, to, wait, waitDays]): Arrow => ({ from, to, wait, waitDays })),
});
const say = (older: PlainDraft, newer: PlainDraft) => changesBetween(older, newer).map((c) => c.before + c.name + c.after);
const AB = draft(['a', 'b'], [['a', 'b']]);

test('a draft against itself, or a copy, has no changes', () => {
  expect(say(AB, AB)).toEqual([]);
  expect(say(AB, { ...structuredClone(AB), number: 7 })).toEqual([]);
});

test('steps added, removed, renamed and moved, in the order the work happens', () => {
  expect(say(AB, draft(['a', 'n@it', 'b'], [['a', 'n'], ['n', 'b']]))).toEqual(['Added N, done by IT.']);
  expect(say(AB, draft(['a', 'b', 'n@shop'], [['a', 'b'], ['b', 'n']]))).toEqual(['Added N, done by LaptopShop, an outside company.']);
  expect(say(draft(['a', 'n', 'b'], [['a', 'n'], ['n', 'b']]), AB)).toEqual(['Removed N.']);
  expect(say(AB, draft(['a=Ask', 'b@it'], [['a', 'b']]))).toEqual(['Ask was called A.', 'B moved from HR to IT.']);
});

test('a team that has gone since still has its name', () => {
  const older = draft(['a@shop', 'b'], [['a', 'b']]);
  expect(say(older, draft(['a', 'b'], [['a', 'b']], ROWS.slice(0, 2)))).toEqual(['A moved from LaptopShop to HR.']);
});

test('waits: new, longer, gone, and ones that are not a length of time', () => {
  const days = draft(['a', 'b'], [['a', 'b', '2 days', 2]]);
  expect(say(AB, days)).toEqual(['B now waits 2 days.']);
  expect(say(days, draft(['a', 'b'], [['a', 'b', '1 week', 7]]))).toEqual(['B now waits 1 week, not 2 days.']);
  expect(say(days, AB)).toEqual(['B no longer waits.']);
  const weekly = draft(['a', 'b'], [['a', 'b', 'weekly file']]);
  expect(say(AB, weekly)).toEqual(['The wait before B is now “weekly file”.']);
  expect(say(days, weekly)).toEqual(['The wait before B is now “weekly file”, not “2 days”.']);
});

test('order: only when no added or removed step explains it', () => {
  const abc = draft(['a', 'b', 'c'], [['a', 'b'], ['b', 'c']]);
  expect(say(abc, draft(['a', 'c', 'b'], [['a', 'c'], ['c', 'b']]))).toEqual(['C now comes after A.', 'B now comes after C.']);
  // b is gone, so of course c follows a. And two new steps in a row explain it as well as one.
  expect(say(abc, draft(['a', 'c'], [['a', 'c']]))).toEqual(['Removed B.']);
  expect(say(AB, draft(['a', 'm', 'n', 'b'], [['a', 'm'], ['m', 'n'], ['n', 'b']]))).toEqual(['Added M, done by HR.', 'Added N, done by HR.']);
  expect(say(abc, draft(['a', 'b', 'c'], [['a', 'b'], ['a', 'c']]))).toEqual(['C now comes after A.']);
  expect(say(abc, draft(['a', 'b', 'c'], [['a', 'b']]))).toEqual(['C no longer comes after B.']);
});

test('work that goes back', () => {
  const back = draft(['a', 'b'], [['a', 'b'], ['b', 'a']]);
  expect(say(AB, back)).toEqual(['Work can now go back to A from B.']);
  expect(say(back, AB)).toEqual(['Work no longer goes back to A from B.']);
});

test('tags go on steps in the newer draft', () => {
  const older = draft(['a', 'b', 'x'], [['a', 'b'], ['b', 'x']]);
  const changes = changesBetween(older, draft(['a', 'b@it', 'n'], [['a', 'b', '2 days', 2], ['b', 'n']]));
  expect(changeTags(changes)).toEqual({ b: 'Changed', n: 'New' });
});
