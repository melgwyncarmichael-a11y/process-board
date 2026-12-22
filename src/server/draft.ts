import 'server-only';
import type { Confidence, DraftView, Evidence } from '@/lib/map';
import { shortDate } from '@/lib/when';
import { roleFor } from './access';
import { evidenceFor } from './evidence';
import { isLatest, openQuestions } from './question-status';
import { nameOf, questionsFor } from './questions';
import type { Person, ProcessRecord, StepRecord } from './sample-data';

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

/** null without access to the process. Viewers see approved versions only, never a draft. */
export function draftFor(record: ProcessRecord, person: Person): DraftView | null {
  const role = roleFor(record, person);
  if (!role) return null;
  // Everyone with a role above viewer may see evidence, so there is nothing more to check here.
  if (role === 'viewer') return { canSee: false };
  const { draft, questions = [], sources } = record;
  if (!draft) return { canSee: true, draft: null };
  const { number, rows, steps, arrows } = draft;
  const asked = new Set(openQuestions(record).map((q) => q.stepId));
  return {
    canSee: true,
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
  };
}
