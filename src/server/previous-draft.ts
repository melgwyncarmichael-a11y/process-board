import 'server-only';
import type { GoBack } from '@/lib/map';
import { roleFor } from './access';
import { isWorking } from './drafting';
import { isPaused, openQuestions } from './question-status';
import type { DraftRecord, Person, ProcessRecord, QuestionRecord } from './sample-data';

/** The one just before the current draft. */
export function previousOf({ draft, earlierDrafts = [] }: ProcessRecord): DraftRecord | undefined {
  if (!draft) return undefined;
  return earlierDrafts.filter((d) => d.number < draft.number).sort((a, b) => b.number - a.number)[0];
}

/** Questions on the draft being left and on the one being copied come along, if their step is in the copy. */
export const comesAlong = (from: number, to: DraftRecord, q: QuestionRecord) =>
  (q.draft === from || q.draft === to.number) && to.steps.some((s) => s.id === q.stepId);

/** What going back would do, for the owner. null for everyone else, and when there is nothing to go back to. */
export function goBackFor(record: ProcessRecord, person: Person): GoBack | null {
  const to = previousOf(record);
  const { draft, questions = [], version } = record;
  if (!draft || !to || roleFor(record, person) !== 'owner') return null;
  // People are checking that work now.
  if (version?.status === 'in_review') return { state: 'being_verified', to: to.number, version: version.number };
  if (isWorking(record)) return { state: 'being_made', to: to.number, makes: draft.number + 1 };

  const open = openQuestions(record);
  const coming = open.filter((q) => comesAlong(draft.number, to, q));
  const aside = new Map<string, number>();
  for (const q of open.filter((x) => !coming.includes(x))) {
    const name = draft.steps.find((s) => s.id === q.stepId)!.name;
    aside.set(name, (aside.get(name) ?? 0) + 1);
  }
  const returning = questions.filter(
    (q) => q.draft === to.number && !q.answer && !isPaused(record, q) && comesAlong(draft.number, to, q),
  );
  return {
    state: 'yes',
    to: to.number,
    makes: draft.number + 1,
    open: open.length,
    coming: coming.length,
    returning: returning.length,
    aside: [...aside].map(([name, count]) => ({ name, count })),
  };
}
