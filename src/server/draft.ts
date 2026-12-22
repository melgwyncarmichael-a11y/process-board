import 'server-only';
import type { DraftView } from '@/lib/map';
import { roleFor } from './access';
import type { Person, ProcessRecord } from './sample-data';

/** null without access to the process. Viewers see approved versions only, never a draft. */
export function draftFor(record: ProcessRecord, person: Person): DraftView | null {
  const role = roleFor(record, person);
  if (!role) return null;
  if (role === 'viewer') return { canSee: false };
  const { draft, questionsFor = [] } = record;
  if (!draft) return { canSee: true, draft: null };
  const { number, rows, steps, arrows } = draft;
  const asked = new Set(questionsFor.flatMap((q) => q.stepIds));
  return {
    canSee: true,
    draft: { number, rows, arrows, steps: steps.map((s) => ({ ...s, hasQuestion: asked.has(s.id) })) },
  };
}
