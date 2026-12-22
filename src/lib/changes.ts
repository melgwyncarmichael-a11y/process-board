import type { Arrow, Row } from './map';

/** A draft as a picture: who does what, in which order. No quotes. */
export type PlainDraft = {
  number: number;
  rows: Row[];
  steps: { id: string; name: string; rowId: string }[];
  arrows: Arrow[];
};
/** One sentence, in the parts either side of the step's name, so the name can be a link. */
export type Change = {
  kind: 'added' | 'removed' | 'changed';
  stepId: string;
  name: string;
  before: string;
  after: string;
};

const byId = <T extends { id: string }>(list: T[], id: string) => list.find((x) => x.id === id);
const has = (draft: PlainDraft, id: string) => Boolean(byId(draft.steps, id));
const joins = (draft: PlainDraft, from: string, to: string) => draft.arrows.some((a) => a.from === from && a.to === to);

/** Whether work gets from one step to the other through nothing but steps that the other draft doesn't have. */
function leadsThroughOnly(draft: PlainDraft, other: PlainDraft, from: string, to: string): boolean {
  const seen = new Set<string>();
  const next = draft.arrows.filter((a) => a.from === from).map((a) => a.to);
  while (next.length > 0) {
    const id = next.pop()!;
    if (has(other, id) || seen.has(id)) continue;
    seen.add(id);
    const on = draft.arrows.filter((a) => a.from === id).map((a) => a.to);
    if (on.includes(to)) return true;
    next.push(...on);
  }
  return false;
}

/** Lines into a step that only `draft` has, and that no added or removed step explains. */
const linesOnlyIn = (draft: PlainDraft, other: PlainDraft, to: string) =>
  draft.arrows.filter(
    (a) => a.to === to && has(other, a.from) && !joins(other, a.from, to) && !leadsThroughOnly(other, draft, a.from, to),
  );

const waitBefore = ({ arrows }: PlainDraft, id: string) => {
  const waits = arrows.filter((a) => a.to === id && a.wait);
  return { text: waits.map((a) => a.wait).join(' and '), timed: waits.every((a) => a.waitDays !== undefined) };
};

/** In the order the work happens now, then the steps that have gone. */
export function changesBetween(older: PlainDraft, newer: PlainDraft): Change[] {
  const changes = newer.steps.flatMap((step): Change[] => {
    const { id, name } = step;
    const row = byId(newer.rows, step.rowId)!;
    const was = byId(older.steps, id);
    if (!was) {
      const who = `${row.name}${row.outside ? ', an outside company' : ''}`;
      return [{ kind: 'added', stepId: id, name, before: 'Added ', after: `, done by ${who}.` }];
    }
    const found: Change[] = [];
    const add = (before: string, after: string) => found.push({ kind: 'changed', stepId: id, name, before, after });

    if (was.name !== name) add('', ` was called ${was.name}.`);
    const oldRow = byId(older.rows, was.rowId)!;
    if (oldRow.name !== row.name) add('', ` moved from ${oldRow.name} to ${row.name}.`);

    const before = waitBefore(older, id);
    const now = waitBefore(newer, id);
    if (before.text !== now.text) {
      if (!now.text) add('', ' no longer waits.');
      else if (before.timed && now.timed) add('', ` now waits ${now.text}${before.text && `, not ${before.text}`}.`);
      else add('The wait before ', ` is now “${now.text}”${before.text && `, not “${before.text}”`}.`);
    }

    const goesBack = (draft: PlainDraft, from: string) =>
      draft.steps.findIndex((s) => s.id === from) >= draft.steps.findIndex((s) => s.id === id);
    const nameOf = (stepId: string) => byId(newer.steps, stepId)!.name;
    const gained = linesOnlyIn(newer, older, id);
    for (const { from } of gained) {
      if (goesBack(newer, from)) add('Work can now go back to ', ` from ${nameOf(from)}.`);
      else add('', ` now comes after ${nameOf(from)}.`);
    }
    for (const { from } of linesOnlyIn(older, newer, id)) {
      if (goesBack(older, from)) add('Work no longer goes back to ', ` from ${nameOf(from)}.`);
      // Where it comes now says enough.
      else if (gained.length === 0) add('', ` no longer comes after ${nameOf(from)}.`);
    }
    return found;
  });
  const gone = older.steps
    .filter((s) => !has(newer, s.id))
    .map((s): Change => ({ kind: 'removed', stepId: s.id, name: s.name, before: 'Removed ', after: '.' }));
  return [...changes, ...gone];
}

export type ChangeTag = 'New' | 'Changed';
export type ChangeTags = Record<string, ChangeTag>;

/** For the steps of the newer draft. */
export const changeTags = (changes: Change[]): ChangeTags =>
  Object.fromEntries(
    changes.filter((c) => c.kind !== 'removed').map((c) => [c.stepId, c.kind === 'added' ? 'New' : 'Changed']),
  );
