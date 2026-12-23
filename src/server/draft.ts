import 'server-only';
import type { PlainDraft } from '@/lib/changes';
import type { Confidence, Differences, DraftView, Evidence } from '@/lib/map';
import { shortDate } from '@/lib/when';
import { roleFor } from './access';
import { draftingFor } from './drafting';
import { evidenceFor } from './evidence';
import { goBackFor, previousOf } from './previous-draft';
import { isLatest, openQuestions } from './question-status';
import { nameOf, questionsFor } from './questions';
import type { DraftRecord, Person, ProcessRecord, StepRecord } from './sample-data';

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
  const asked = new Set(openQuestions(record).map((q) => q.stepId));
  return {
    canSee: true,
    drafting,
    draft: {
      number,
      rows,
      arrows,
      steps: steps.map((step) => {
        const { id, name, rowId } = step;
        const evidence = evidenceFor(step, sources);
        const answers = questions.flatMap(({ stepId, answer, ...q }) =>
          answer && stepId === id && isLatest(record, q)
            ? [{ text: answer.text, by: nameOf(answer.by), at: shortDate(new Date(answer.at)) }]
            : [],
        );
        return { id, name, rowId, hasQuestion: asked.has(id), evidence, confidence: confidenceIn(step, evidence), answers };
      }),
    },
    questions: questionsFor(record, person)!,
    previous: previous ? picture(previous) : null,
    copyOf: copyOf ? { number: copyOf.number, by: nameOf(copyOf.by), at: shortDate(new Date(copyOf.at)) } : null,
    differences: differencesIn(draft, record),
    goBack: goBackFor(record, person),
  };
}
