import 'server-only';
import type { PlainDraft } from '@/lib/changes';
import type { Confidence, Differences, DraftView, Evidence, MapStep } from '@/lib/map';
import { shortDate } from '@/lib/when';
import { roleFor } from './access';
import { limitsFor } from './ai-limits';
import { draftingFor } from './drafting';
import { evidenceFor } from './evidence';
import { goBackFor, previousOf } from './previous-draft';
import { isLatest, isUsedBy, openQuestions } from './question-status';
import { nameOf, questionsFor } from './questions';
import {
  type DraftRecord,
  type Person,
  type ProcessRecord,
  type StepRecord,
  type UsedAnswer,
  usedAnswer,
} from './sample-data';

const NO_EVIDENCE =
  'Nothing it came from can be used now. Add a source, or ask someone who knows this step to check it.';

function confidenceIn({ doubt }: StepRecord, evidence: Evidence[]): Confidence {
  const shown = new Set(evidence.flatMap((e) => (e.state === 'shown' ? [e.sourceId] : [])));
  const lost = evidence.filter((e) => e.state !== 'shown').length;
  if (shown.size === 0) {
    return { level: 'none', why: NO_EVIDENCE };
  }
  const why = [lost > 0 && `${lost} of its ${shown.size + lost} sources can't be used now.`, doubt].filter(Boolean);
  return why.length > 0 ? { level: 'low', why: why.join(' ') } : { level: 'normal' };
}

/** Without the quotes and doubts behind it. */
const picture = ({ number, rows, steps, arrows }: DraftRecord): PlainDraft => ({
  number,
  rows,
  steps: steps.map(({ id, name, rowId }) => ({ id, name, rowId })),
  arrows,
});

/** Both sides or neither: one alone would say what the other one is about. */
function differencesIn({ steps, differences = [] }: DraftRecord, { sources }: ProcessRecord): Differences {
  const shown = differences.flatMap(({ stepId, ...sides }) => {
    const step = steps.find((s) => s.id === stepId)!;
    const [guide] = evidenceFor({ evidence: [sides.guide] }, sources);
    const [people] = evidenceFor({ evidence: [sides.people] }, sources);
    if (guide.state !== 'shown' || people.state !== 'shown') return [];
    return [{ step: { id: stepId, name: step.name }, guide, people }];
  });
  return { shown, hidden: differences.length - shown.length };
}

/** Whether an answer wasn't in the draft before. */
const isNewSince = (previous: DraftRecord | undefined) => (u: UsedAnswer) =>
  !previous?.uses.some((p) => p.questionId === u.questionId && p.text === u.text && p.by === u.by);

/** null without access to the process. Viewers see approved versions only, never a draft. */
export function draftFor(record: ProcessRecord, person: Person): DraftView | null {
  const role = roleFor(record, person);
  if (!role) return null;
  // Everyone with a role above viewer may see evidence, so there is nothing more to check here.
  if (role === 'viewer') return { canSee: false };
  const { draft, questions = [], sources } = record;
  const drafting = draftingFor(record, person);
  if (!draft) return { canSee: true, draft: null, drafting };
  const { number, rows, steps, arrows, copyOf } = draft;
  const previous = previousOf(record);
  const said = ({ text, by, at }: UsedAnswer, isUsed: boolean) => ({
    text,
    by: nameOf(by),
    at: shortDate(new Date(at)),
    used: isUsed,
  });
  const waiting = questions.filter((q) => q.answer && isLatest(record, q) && !isUsedBy(draft, q)).map(usedAnswer);
  const asked = new Set(openQuestions(record).map((q) => q.stepId));
  const mapSteps = steps.map((step): MapStep => {
    const { id, name, rowId } = step;
    const evidence = evidenceFor(step, sources);
    const here = (a: UsedAnswer) => a.stepId === id;
    const answers = [
      ...draft.uses.filter(here).map((a) => said(a, true)),
      ...waiting.filter(here).map((a) => said(a, false)),
    ];
    return { id, name, rowId, hasQuestion: asked.has(id), evidence, confidence: confidenceIn(step, evidence), answers };
  });
  return {
    canSee: true,
    drafting,
    draft: {
      number,
      rows,
      arrows,
      steps: mapSteps,
    },
    questions: questionsFor(record, person)!,
    previous: previous ? picture(previous) : null,
    copyOf: copyOf ? { number: copyOf.number, by: nameOf(copyOf.by), at: shortDate(new Date(copyOf.at)) } : null,
    differences: differencesIn(draft, record),
    limits: limitsFor(record, mapSteps),
    answersUsed: copyOf ? 0 : draft.uses.filter(isNewSince(previous)).length,
    goBack: goBackFor(record, person),
  };
}
