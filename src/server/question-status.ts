import 'server-only';
import type { ProcessRecord, QuestionRecord } from './sample-data';
import { canQuote } from './source-status';

export const isLatest = ({ draft }: ProcessRecord, q: Pick<QuestionRecord, 'draft'>) => q.draft === draft?.number;

/** Its wording may repeat any source behind it, so all of them must be usable. */
export const isPaused = ({ sources }: ProcessRecord, { because }: QuestionRecord) =>
  !because.every(({ sourceId }) => {
    const source = sources.find((s) => s.id === sourceId);
    return source && canQuote(source);
  });

/** Every count of questions, and every "?", comes from here. */
export const openQuestions = (record: ProcessRecord): QuestionRecord[] =>
  (record.questions ?? []).filter((q) => isLatest(record, q) && !q.answer && !isPaused(record, q));
