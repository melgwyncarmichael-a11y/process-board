import 'server-only';
import type { DraftRecord, ProcessRecord, QuestionRecord } from './sample-data';
import { canQuote } from './source-status';

export const isLatest = ({ draft }: ProcessRecord, q: Pick<QuestionRecord, 'draft'>) => q.draft === draft?.number;

/** A source behind it was removed, so it can never be asked again. */
export const isGone = ({ sources }: ProcessRecord, { because }: QuestionRecord) =>
  because.some(({ sourceId }) => !sources.some((s) => s.id === sourceId));

/** This draft was made with the answer as it is now. */
export const isUsedBy = (draft: DraftRecord, { id, answer }: QuestionRecord) =>
  draft.uses.some((u) => u.questionId === id && u.by === answer?.by && u.text === answer.text);

/** Its wording may repeat any source behind it, so all of them must be usable. */
export const isPaused = ({ sources }: ProcessRecord, { because }: QuestionRecord) =>
  !because.every(({ sourceId }) => {
    const source = sources.find((s) => s.id === sourceId);
    return source && canQuote(source);
  });

/** Every count of questions, and every "?", comes from here. */
export const openQuestions = (record: ProcessRecord): QuestionRecord[] =>
  (record.questions ?? []).filter((q) => isLatest(record, q) && !q.answer && !isPaused(record, q));
