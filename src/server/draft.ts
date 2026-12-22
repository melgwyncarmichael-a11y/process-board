import 'server-only';
import type { Confidence, DraftView, Evidence } from '@/lib/map';
import { roleFor } from './access';
import type { Person, ProcessRecord, SourceRecord, StepRecord } from './sample-data';
import { statusOf } from './source-status';
import { quoteFrom } from './sources';

/**
 * The words a step came from. Only words that everyone still agrees to leave the server.
 * A source that can't be used is listed once, after the rest, and one that was removed isn't named.
 */
function evidenceFor(step: StepRecord, sources: SourceRecord[]): Evidence[] {
  const shown: Evidence[] = [];
  const lost = new Map<string, Evidence>();
  for (const { sourceId, quote, at } of step.evidence) {
    const source = sources.find((s) => s.id === sourceId);
    if (!source) lost.set(sourceId, { state: 'removed' });
    else if (statusOf(source) !== 'read') lost.set(sourceId, { state: 'not_usable', sourceId, source: source.name });
    else shown.push({ state: 'shown', sourceId, source: source.name, at, quote: quoteFrom(source, quote) });
  }
  return [...shown, ...lost.values()];
}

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
  const { draft, questionsFor = [], sources } = record;
  if (!draft) return { canSee: true, draft: null };
  const { number, rows, steps, arrows } = draft;
  const asked = new Set(questionsFor.flatMap((q) => q.stepIds));
  return {
    canSee: true,
    draft: {
      number,
      rows,
      arrows,
      steps: steps.map((step) => {
        const { id, name, rowId } = step;
        const evidence = evidenceFor(step, sources);
        return { id, name, rowId, hasQuestion: asked.has(id), evidence, confidence: confidenceIn(step, evidence) };
      }),
    },
  };
}
