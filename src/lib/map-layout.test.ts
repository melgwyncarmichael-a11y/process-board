import { PROCESSES } from '@/server/sample-data';
import type { Arrow } from './map';
import { CARD, NAMES_WIDTH, layoutMap } from './map-layout';

type Box = { x: number; y: number; width: number; height: number };
type Input = Parameters<typeof layoutMap>;
const touch = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const pairs = <T,>(list: T[]) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b] as const));

/** Everything wrong with a map, in words. */
function problems(...input: Input): string[] {
  const { width, height, cards, lines, rows } = layoutMap(...input);
  const boxes = cards.map((c) => ({ ...c, ...CARD }));
  const labels = lines.flatMap((l) => (l.label ? [{ ...l.label, height: 15 }] : []));
  const found: string[] = [];
  if (pairs(boxes).some(([a, b]) => touch(a, b))) found.push('cards overlap');
  if (pairs(labels).some(([a, b]) => touch(a, b))) found.push('labels overlap');
  if (labels.some((l) => boxes.some((b) => touch(l, b)))) found.push('label on a card');
  for (const [i, row] of rows.entries()) {
    if (Math.abs(row.y - (i ? rows[i - 1].y + rows[i - 1].height : 0)) > 0.01) found.push('gap between rows');
  }
  for (const c of cards) {
    const row = rows.find((r) => r.id === input[1].find((s) => s.id === c.id)!.rowId)!;
    if (c.y < row.y || c.y + CARD.height > row.y + row.height) found.push('card outside its row');
  }
  for (const { points } of lines) {
    if (points.some(([x, y]) => x < NAMES_WIDTH || x > width || y < 0 || y > height)) found.push('line outside the map');
    points.slice(1).forEach(([x2, y2], i) => {
      const [x1, y1] = points[i];
      if (Math.abs(x1 - x2) > 0.01 && Math.abs(y1 - y2) > 0.01) found.push('slanted line');
      // Lines start and end on the edge of a card, so pull the ends in slightly.
      const upright = Math.abs(x1 - x2) < 0.01;
      const line = {
        x: Math.min(x1, x2) + (upright ? -0.5 : 0.5),
        y: Math.min(y1, y2) + (upright ? 0.5 : -0.5),
        width: upright ? 1 : Math.abs(x1 - x2) - 1,
        height: upright ? Math.abs(y1 - y2) - 1 : 1,
      };
      if (boxes.some((b) => touch(line, b))) found.push('line through a card');
    });
  }
  // Crossing is fine. Running along each other makes two arrows look like one.
  const parts = lines.flatMap(({ points }, line) =>
    points.slice(1).map(([x2, y2], i) => {
      const [x1, y1] = points[i];
      return { line, x: [Math.min(x1, x2), Math.max(x1, x2)], y: [Math.min(y1, y2), Math.max(y1, y2)] };
    }),
  );
  const shared = (a: number[], b: number[]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
  const along = (a: number[], b: number[], c: number[], d: number[]) => shared(a, b) > 1 && shared(c, d) > -2;
  const onTop = pairs(parts).some(([a, b]) => {
    if (a.line === b.line) return false;
    const flat = a.y[0] === a.y[1] && b.y[0] === b.y[1];
    const upright = a.x[0] === a.x[1] && b.x[0] === b.x[1];
    return (flat && along(a.x, b.x, a.y, b.y)) || (upright && along(a.y, b.y, a.x, b.x));
  });
  if (onTop) found.push('lines on top of each other');
  return [...new Set(found)];
}

const rowsOf = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}` }));
const steps = (...rowIds: string[]) => rowIds.map((rowId, i) => ({ id: `s${i}`, rowId }));
const arrow = (from: number, to: number, wait?: string): Arrow => ({ from: `s${from}`, to: `s${to}`, wait });
const columns = (...input: Input) => {
  const { cards } = layoutMap(...input);
  const xs = [...new Set(cards.map((c) => c.x))].sort((a, b) => a - b);
  return cards.map((c) => xs.indexOf(c.x));
};

test('Onboarding: each step sits one place after the furthest step before it', () => {
  const { rows, steps: list, arrows } = PROCESSES[0].draft!;
  expect(columns(rows, list, arrows)).toEqual([0, 1, 2, 3, 4, 2, 3, 1]);
  expect(layoutMap(rows, list, arrows)).toEqual(layoutMap(rows, list, arrows));
});

test('every sample map is drawn without problems', () => {
  const wrong = PROCESSES.flatMap(({ draft, name }) =>
    draft ? problems(draft.rows, draft.steps, draft.arrows).map((p) => `${name}: ${p}`) : [],
  );
  expect(wrong).toEqual([]);
});

test('work sent back is drawn, but moves nothing', () => {
  const input = [rowsOf(1), steps('r0', 'r0', 'r0')] as const;
  const forward = [arrow(0, 1), arrow(1, 2)];
  expect(columns(...input, [...forward, arrow(2, 0), arrow(1, 1)])).toEqual([0, 1, 2]);
  expect(layoutMap(...input, [...forward, arrow(2, 0)]).lines).toHaveLength(3);
  expect(problems(...input, [...forward, arrow(2, 0), arrow(1, 1)])).toEqual([]);
});

test('no arrows, two starts, one step, and nothing at all', () => {
  expect(columns(rowsOf(2), steps('r0', 'r0', 'r1'), [])).toEqual([0, 1, 0]);
  expect(columns(rowsOf(2), steps('r0', 'r1', 'r0'), [arrow(0, 2), arrow(1, 2)])).toEqual([0, 0, 1]);
  expect(problems(rowsOf(1), steps('r0'), [])).toEqual([]);
  expect(problems([], [], [])).toEqual([]);
});

test('a line leaving one card and a line reaching the next one stay apart', () => {
  const input: Input = [rowsOf(2), steps('r0', 'r1', 'r0', 'r1'), [arrow(0, 3), arrow(1, 2)]];
  expect(problems(...input)).toEqual([]);
});

test('500 random maps: nothing overlaps and no line crosses a card', () => {
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };
  for (let map = 0; map < 500; map++) {
    const rows = rowsOf(1 + random(6));
    const list = steps(...Array.from({ length: 1 + random(20) }, () => `r${random(rows.length)}`));
    const arrows: Arrow[] = [];
    for (let i = 0; i < list.length * 1.5; i++) {
      const next = arrow(random(list.length), random(list.length), [undefined, '2 days', 'weekly file', 'about 3 weeks'][random(4)]);
      const same = arrows.some((a) => a.from === next.from && a.to === next.to);
      if (!same && arrows.filter((a) => a.to === next.to).length < 3) arrows.push(next);
    }
    expect(problems(rows, list, arrows), `map ${map}`).toEqual([]);
  }
});
