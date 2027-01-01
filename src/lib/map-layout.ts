import type { Arrow } from './map';

/** All sizes are in pixels. */
export const CARD = { width: 120, height: 72 };
export const NAMES_WIDTH = 124;
/** How far apart two lines in the same gap are. */
const TRACK = 8;
const LETTER = 7;
/** Closer than this, two lines look like one. */
const APART = 4;

type Point = [x: number, y: number];
export type MapLayout = {
  width: number;
  height: number;
  rows: { id: string; y: number; height: number }[];
  cards: { id: string; x: number; y: number }[];
  lines: { arrow: Arrow; points: Point[]; label?: { x: number; y: number; width: number } }[];
};

/**
 * Cards sit on a grid. Lines run only in the gaps between the cards, each on its own track,
 * so they can never cross a card. The same draft always gives the same map.
 */
export function layoutMap(
  rows: { id: string }[],
  steps: { id: string; rowId: string }[],
  arrows: Arrow[],
): MapLayout {
  // Column: one after the furthest earlier step that leads here, or further if that place is taken.
  // Arrows back to an earlier step don't count, or a loop would push its steps along forever.
  const order = new Map(steps.map((s, i) => [s.id, i]));
  const places = new Map<string, { row: number; col: number }>();
  const taken = new Set<string>();
  steps.forEach((step, i) => {
    const row = rows.findIndex((r) => r.id === step.rowId);
    const before = arrows.filter((a) => a.to === step.id && order.get(a.from)! < i);
    let col = Math.max(0, ...before.map((a) => places.get(a.from)!.col + 1));
    while (taken.has(`${row} ${col}`)) col++;
    taken.add(`${row} ${col}`);
    places.set(step.id, { row, col });
  });
  const all = [...places.values()];
  const columns = Math.max(0, ...all.map((p) => p.col + 1));

  // How each line travels. `beside[c]` counts lines in the gap left of column c, `above[r]` those above row r.
  const beside = Array<number>(columns + 1).fill(0);
  const above = Array<number>(rows.length + 1).fill(0);
  const outOf = (id: string) => arrows.filter((a) => a.from === id);
  const into = (id: string) => arrows.filter((a) => a.to === id);
  const routes = arrows.map((arrow) => {
    const from = places.get(arrow.from)!;
    const to = places.get(arrow.to)!;
    const alone = outOf(arrow.from).length === 1 && into(arrow.to).length === 1;
    const clear = !all.some((p) => p.row === from.row && p.col > from.col && p.col < to.col);
    if (alone && clear && from.row === to.row && to.col > from.col) return { arrow, from, to };
    const first = beside[from.col + 1]++;
    if (to.col === from.col + 1) return { arrow, from, to, first };
    const last = beside[to.col]++;
    // Along the edge of the row it leaves, on the side nearer to where it is going.
    const edge = to.row > from.row ? to.row : to.row < from.row ? from.row : from.row + 1;
    return { arrow, from, to, first, far: { last, edge, track: above[edge]++ } };
  });

  // A gap is as wide as its lines and longest label need.
  const labelRoom = Array<number>(columns + 1).fill(0);
  for (const { arrow, to } of routes) {
    if (arrow.wait) labelRoom[to.col] = Math.max(labelRoom[to.col], arrow.wait.length * LETTER + 8);
  }
  const gapWidth = beside.map((n, c) =>
    c === 0 && n === 0 && labelRoom[0] === 0 ? 12 : Math.max(48, 20 + n * TRACK + labelRoom[c]),
  );
  const gapHeight = above.map((n) => Math.max(38, 16 + n * TRACK));

  const left: number[] = [];
  let width = NAMES_WIDTH;
  for (let c = 0; c < columns; c++) {
    left[c] = width + gapWidth[c];
    width = left[c] + CARD.width;
  }
  const gapLeft = (c: number) => (c === 0 ? NAMES_WIDTH : left[c - 1] + CARD.width);
  width += beside[columns] > 0 ? gapWidth[columns] : 24;

  const top: number[] = [];
  let height = 0;
  for (let r = 0; r < rows.length; r++) {
    top[r] = height + gapHeight[r];
    height = top[r] + CARD.height;
  }
  const gapTop = (r: number) => (r === 0 ? 0 : top[r - 1] + CARD.height);
  height += gapHeight[rows.length];

  /** Where lines meet the side of a card, from its top. */
  const spread = (list: Arrow[]) => list.map((_, i) => (CARD.height * (i + 1)) / (list.length + 1));
  const arrives = new Map<Arrow, number>();
  for (const { id } of steps) into(id).forEach((arrow, i) => arrives.set(arrow, spread(into(id))[i]));

  // Lines leaving a card share the gap with those reaching the next one. At the same height they would look
  // like one line, so the leaving ones make room. The others can't: their labels need the space.
  const leaves = new Map<Arrow, number>();
  const idAt = new Map([...places].map(([id, { row, col }]) => [`${row} ${col}`, id]));
  const straight = new Set(routes.filter((r) => r.first === undefined).map((r) => r.arrow));
  for (const [id, { row, col }] of places) {
    const out = outOf(id);
    const next = idAt.get(`${row} ${col + 1}`);
    const used = next ? into(next).map((arrow) => arrives.get(arrow)!) : [];
    const isFree = (y: number) => used.every((u) => Math.abs(u - y) >= APART);
    const free = Array.from({ length: CARD.height - 1 }, (_, i) => i + 1).filter(isFree);
    let heights = spread(out);
    if (!out.some((arrow) => straight.has(arrow)) && !heights.every(isFree) && free.length > out.length) {
      heights = out.map((_, i) => free[Math.floor((free.length * (i + 1)) / (out.length + 1))]);
    }
    out.forEach((arrow, i) => leaves.set(arrow, heights[i]));
  }
  const trackX = (c: number, n: number) => gapLeft(c) + 10 + n * TRACK;

  const lines = routes.map(({ arrow, from, to, first, far }) => {
    const start: Point = [left[from.col] + CARD.width, top[from.row] + leaves.get(arrow)!];
    const end: Point = [left[to.col], top[to.row] + arrives.get(arrow)!];
    const points: Point[] = [start];
    if (first !== undefined) {
      const x = trackX(from.col + 1, first);
      points.push([x, start[1]]);
      if (far) {
        const y = gapTop(far.edge) + 8 + far.track * TRACK;
        const lastX = trackX(to.col, far.last);
        points.push([x, y], [lastX, y], [lastX, end[1]]);
      } else {
        points.push([x, end[1]]);
      }
    }
    points.push(end);
    const labelWidth = (arrow.wait?.length ?? 0) * LETTER;
    return {
      arrow,
      points,
      // Just before the arrowhead.
      label: arrow.wait ? { x: end[0] - 10 - labelWidth, y: end[1] - 17, width: labelWidth } : undefined,
    };
  });

  // A row reaches halfway into the gaps around it.
  const edges = rows.map((_, r) => (r === 0 ? 0 : gapTop(r) + gapHeight[r] / 2));
  return {
    width,
    height,
    rows: rows.map(({ id }, r) => ({ id, y: edges[r], height: (edges[r + 1] ?? height) - edges[r] })),
    cards: steps.map(({ id }) => ({ id, x: left[places.get(id)!.col], y: top[places.get(id)!.row] })),
    lines,
  };
}
