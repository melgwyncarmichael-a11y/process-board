import 'server-only';
import { nameKey } from '@/lib/new-process';
import { COMPANY_ANSWERS } from '@/lib/questions';
import { type DraftRecord, type DraftingRecord, type ProcessRecord, type QuestionRecord, usedAnswer } from './sample-data';

// The simulated AI. The real one replaces this file. It never makes anything up: a first draft is written
// in the sample data, and a next one is the same map with what people answered.

export const READ_MS = 1200;
export const DRAW_MS = 3000;

export type Stage = { state: 'reading'; index: number } | { state: 'drawing' } | { state: 'done' } | { state: 'failed' };

const total = (job: DraftingRecord) => job.reads.length * READ_MS + DRAW_MS;

export function stageOf(job: DraftingRecord, now: number): Stage {
  const spent = now - job.startedAt;
  if (job.willFail && spent >= total(job) / 2) return { state: 'failed' };
  if (spent >= total(job)) return { state: 'done' };
  const index = Math.max(0, Math.floor(spent / READ_MS));
  return index < job.reads.length ? { state: 'reading', index } : { state: 'drawing' };
}

export const percentOf = (job: DraftingRecord, now: number) =>
  Math.min(99, Math.max(0, Math.round(((now - job.startedAt) / total(job)) * 100)));

/** An outside company the owner has confirmed gets its step. One they say isn't loses it. */
function followCompanyAnswer(draft: DraftRecord, record: ProcessRecord, { id, company, because, answer }: QuestionRecord) {
  const step = company?.step;
  if (!step) return;
  const there = draft.steps.find((s) => s.id === step.id);
  if (answer!.text !== COMPANY_ANSWERS.yes) {
    if (!there) return;
    draft.steps = draft.steps.filter((s) => s !== there);
    draft.arrows = draft.arrows.filter((a) => a.from !== there.id && a.to !== there.id);
    draft.rows = draft.rows.filter((r) => r.id !== there.rowId || draft.steps.some((s) => s.rowId === r.id));
    return;
  }
  // Not listed: it has been taken off Sources since.
  const listed = record.companies?.find((c) => nameKey(c.name) === nameKey(company.name));
  if (there || !listed) return;
  const at = draft.steps.findIndex((s) => s.id === step.before);
  if (at === -1) throw new Error(`${id} needs the step ${step.before}`);
  if (!draft.rows.some((r) => r.id === listed.id)) draft.rows.push({ id: listed.id, name: listed.name, outside: true });
  draft.steps.splice(at, 0, { id: step.id, name: step.name, rowId: listed.id, evidence: because, doubt: step.doubt });
  if (draft.steps.some((s) => s.id === step.after)) draft.arrows.push({ from: step.after, to: step.id });
  draft.arrows.push({ from: step.id, to: step.before });
}

/** `read`: the sources that could still be used at the end. `answers`: the ones that go into it. */
export function makeDraft(
  record: ProcessRecord,
  job: DraftingRecord,
  read: string[],
  answers: QuestionRecord[],
): { draft: DraftRecord; questions: QuestionRecord[] } {
  const { draft: before, firstDraft } = record;
  if (!before) {
    const { questions, rows, steps, arrows } = structuredClone(firstDraft!);
    return { draft: { number: job.makes, rows, steps, arrows, readBy: read, uses: [] }, questions };
  }
  const { copyOf: _, ...map } = structuredClone(before);
  const kept = map.uses.filter((u) => !answers.some((q) => q.id === u.questionId));
  const draft: DraftRecord = { ...map, number: job.makes, readBy: read, uses: [...kept, ...answers.map(usedAnswer)] };
  for (const q of answers) followCompanyAnswer(draft, record, q);
  return { draft, questions: [] };
}
