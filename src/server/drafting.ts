import 'server-only';
import type { DraftingView, LeftOut } from '@/lib/drafting';
import { roleFor } from './access';
import { demoRolesEnabled } from './demo-roles';
import { logChange } from './log-change';
import { makeDraft, percentOf, stageOf } from './make-draft';
import { isLatest, openQuestions } from './question-status';
import type { Person, ProcessRecord, SourceRecord } from './sample-data';
import { canQuote, statusOf } from './source-status';
import type { Data } from './store';

/** Allowed now, and the simulated AI has a sample of its words. */
const canRead = (source: SourceRecord) =>
  Boolean(source.excerpt) && canQuote(source) && statusOf(source) !== 'transcribing';

export function isWorking({ drafting }: ProcessRecord, now = Date.now()): boolean {
  return Boolean(drafting && ['reading', 'drawing'].includes(stageOf(drafting, now).state));
}

/** Answers that no draft has used yet. */
const newAnswers = (record: ProcessRecord) => (record.questions ?? []).filter((q) => q.answer && isLatest(record, q));

/** What starting a draft now would do, or why it can't. null when there is nothing to make one from. */
export function startFor(record: ProcessRecord) {
  const { draft, firstDraft, sources, version } = record;
  // People are checking that work now.
  if (version?.status === 'in_review') return null;
  const answers = newAnswers(record);
  if (draft && answers.length === 0) return null;
  if (!draft && !firstDraft) return { state: 'no_sample' } as const;
  const reads = sources.filter(canRead);
  const makes = (draft?.number ?? 0) + 1;
  if (reads.length === 0) return { state: 'nothing_to_read', makes } as const;
  return { state: 'can_start', makes, reads, answers } as const;
}

function leftOut(source: SourceRecord): LeftOut[] {
  if (canRead(source)) return [];
  const status = statusOf(source);
  const why = status === 'read' || status === 'ready' ? 'no_words' : status;
  return [{ name: source.name, why }];
}

/** null for viewers, who don't see drafts, and when there is nothing to say. */
export function draftingFor(record: ProcessRecord, person: Person, now = Date.now()): DraftingView | null {
  const role = roleFor(record, person);
  if (!role || role === 'viewer') return null;
  const { drafting: job, sources } = record;
  if (job) {
    const stage = stageOf(job, now);
    if (stage.state === 'failed') return { state: 'failed', makes: job.makes, ...(role === 'owner' && { job: job.id }) };
    return {
      state: 'working',
      makes: job.makes,
      percent: percentOf(job, now),
      reading:
        stage.state === 'reading'
          ? {
              name: sources.find((s) => s.id === job.reads[stage.index])?.name,
              at: stage.index + 1,
              of: job.reads.length,
            }
          : null,
    };
  }
  const start = role === 'owner' ? startFor(record) : null;
  if (start?.state !== 'can_start') return start;
  return {
    state: 'can_start',
    makes: start.makes,
    reads: start.reads.map((s) => s.name),
    leftOut: sources.flatMap(leftOut),
    answers: start.answers.length,
    open: openQuestions(record).length,
    canFail: demoRolesEnabled(),
  };
}

/** Puts every finished draft in place. Runs before anything reads the data, and does nothing the second time. */
export function settle(data: Data, now = Date.now()): void {
  for (const record of data.records) {
    const job = record.drafting;
    if (!job || stageOf(job, now).state !== 'done') continue;
    // Consent may have been taken back, or a source removed, while the AI was working.
    const read = record.sources.filter((s) => job.reads.includes(s.id) && canRead(s));
    if (read.length === 0) {
      job.willFail = true;
      continue;
    }
    const { draft, questions } = makeDraft(record, job, read.map((s) => s.id));
    for (const source of read) source.used = true;
    // Answers it used stay with the draft they were about. The rest move on, also answers that came too late.
    for (const q of record.questions ?? []) if (isLatest(record, q) && !job.answers.includes(q.id)) q.draft = draft.number;
    record.questions = [...(record.questions ?? []), ...questions];
    if (record.draft) record.earlierDrafts = [...(record.earlierDrafts ?? []), record.draft];
    record.draft = draft;
    delete record.drafting;
    const from = `${read.length} ${read.length === 1 ? 'source' : 'sources'}`;
    logChange(data, record, { name: 'The AI' }, `drafted ${record.name} draft ${draft.number} from ${from}`);
  }
}
