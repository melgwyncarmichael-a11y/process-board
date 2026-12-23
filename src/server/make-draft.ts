import 'server-only';
import type { DraftRecord, DraftingRecord, ProcessRecord, QuestionRecord } from './sample-data';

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

/** An outside company the owner has confirmed gets its step. */
function addCompanyStep(draft: DraftRecord, record: ProcessRecord, { id, company, because }: QuestionRecord) {
  const step = company?.step;
  const listed = record.companies?.find((c) => c.name.toLowerCase() === company?.name.toLowerCase());
  // Not listed: the answer was no, or the company has been removed since.
  if (!step || !listed || draft.steps.some((s) => s.id === step.id)) return;
  const at = draft.steps.findIndex((s) => s.id === step.before);
  if (at === -1) throw new Error(`${id} needs the step ${step.before}`);
  if (!draft.rows.some((r) => r.id === listed.id)) draft.rows.push({ id: listed.id, name: listed.name, outside: true });
  draft.steps.splice(at, 0, { id: step.id, name: step.name, rowId: listed.id, evidence: because, doubt: step.doubt });
  if (draft.steps.some((s) => s.id === step.after)) draft.arrows.push({ from: step.after, to: step.id });
  draft.arrows.push({ from: step.id, to: step.before });
}

/** `read`: the ids of the sources that could still be used at the end. */
export function makeDraft(
  record: ProcessRecord,
  job: DraftingRecord,
  read: string[],
): { draft: DraftRecord; questions: QuestionRecord[] } {
  const { draft: before, firstDraft, questions = [] } = record;
  if (!before) {
    const { questions: asked, rows, steps, arrows } = structuredClone(firstDraft!);
    return { draft: { number: job.makes, rows, steps, arrows, readBy: read }, questions: asked };
  }
  const { copyOf: _, ...map } = structuredClone(before);
  const draft: DraftRecord = { ...map, number: job.makes, readBy: read };
  for (const q of questions) if (job.answers.includes(q.id)) addCompanyStep(draft, record, q);
  return { draft, questions: [] };
}
