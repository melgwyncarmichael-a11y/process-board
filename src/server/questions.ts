import 'server-only';
import type { OpenQuestion, QuestionsView } from '@/lib/questions';
import { savedLabel, shortDate } from '@/lib/when';
import { capabilitiesFor, roleFor } from './access';
import { isWorking } from './drafting';
import { evidenceFor } from './evidence';
import { isGone, isLatest, isPaused, openQuestions } from './question-status';
import { PEOPLE, type Person, type ProcessRecord, type QuestionRecord } from './sample-data';

export const nameOf = (id: string) => PEOPLE.find((p) => p.id === id)!.name;

const mayAnswer = (record: ProcessRecord, person: Person) =>
  Boolean(roleFor(record, person)) && capabilitiesFor(record, person).canAnswerQuestions;

/** The person it is for, or the owner. Only the owner can say what is an outside company. */
export const canAnswer = (record: ProcessRecord, q: QuestionRecord, person: Person): boolean =>
  roleFor(record, person) === 'owner' ||
  (q.kind !== 'company' && q.forId === person.id && mayAnswer(record, person));

/** Whoever does that step's work comes first. */
export function canAsk(record: ProcessRecord, q: QuestionRecord, person: Person): Person[] {
  if (q.kind === 'company' || !canAnswer(record, q, person)) return [];
  const rowId = record.draft?.steps.find((s) => s.id === q.stepId)?.rowId;
  const does = (p: Person) =>
    record.members.some((m) => m.personId === p.id && m.laneIds?.some((lane) => lane === rowId));
  return PEOPLE.filter((p) => p.id !== person.id && p.id !== q.forId && mayAnswer(record, p)).sort(
    (a, b) => Number(does(b)) - Number(does(a)) || a.name.localeCompare(b.name),
  );
}

/** Not once a draft has used it, or is using it now. */
export const canChange = (record: ProcessRecord, q: QuestionRecord, person: Person): boolean =>
  isLatest(record, q) &&
  q.answer?.by === person.id &&
  mayAnswer(record, person) &&
  !(isWorking(record) && record.drafting!.answers.includes(q.id));

/** null for viewers, who don't see drafts, and when there is no draft. */
export function questionsFor(record: ProcessRecord, person: Person, now = new Date()): QuestionsView | null {
  const role = roleFor(record, person);
  const { draft, questions = [], sources } = record;
  if (!role || role === 'viewer' || !draft) return null;

  const stepOf = (q: QuestionRecord) => {
    const step = draft.steps.find((s) => s.id === q.stepId);
    return { id: q.stepId, name: step?.name ?? 'A step that has gone' };
  };
  const open = openQuestions(record).map((q): OpenQuestion => {
    const unsent = q.unsent?.[person.id];
    return {
      id: q.id,
      kind: q.kind,
      step: stepOf(q),
      ask: q.ask,
      because: evidenceFor({ evidence: q.because }, sources),
      for: nameOf(q.forId),
      isMine: q.forId === person.id,
      canAnswer: canAnswer(record, q, person),
      canAsk: canAsk(record, q, person).map((p) => ({ id: p.id, label: `${p.name}, ${p.job}` })),
      ...(unsent && { unsent: { text: unsent.text, saved: savedLabel(unsent.at, now) } }),
    };
  });

  return {
    open: open.sort((a, b) => Number(b.isMine) - Number(a.isMine)),
    paused: questions.filter((q) => isLatest(record, q) && !q.answer && isPaused(record, q) && !isGone(record, q)).length,
    answered: questions.flatMap((q) =>
      q.answer
        ? [
            {
              id: q.id,
              kind: q.kind,
              step: stepOf(q),
              ask: isPaused(record, q) ? null : q.ask,
              text: q.answer.text,
              by: nameOf(q.answer.by),
              at: shortDate(new Date(q.answer.at)),
              draft: q.draft,
              canChange: canChange(record, q, person),
            },
          ]
        : [],
    ),
  };
}
