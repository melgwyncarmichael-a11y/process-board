import 'server-only';
import type { AiLimits, MapStep } from '@/lib/map';
import { KINDS, type SourceKind } from '@/lib/sources';
import type { ProcessRecord } from './sample-data';
import { canQuote, statusOf } from './source-status';

/** What the current draft was made from, and what it wasn't. Only for people who may see drafts. */
export function limitsFor({ draft, sources }: ProcessRecord, steps: MapStep[]): AiLimits {
  const wasRead = (id: string) => draft!.readBy.includes(id);
  const read = sources.filter((s) => wasRead(s.id) && canQuote(s));
  return {
    read: (Object.keys(KINDS) as SourceKind[]).flatMap((kind) => {
      const count = read.filter((s) => s.kind === kind).length;
      return count > 0 ? [{ kind, count }] : [];
    }),
    notRead: sources
      .filter((s) => !wasRead(s.id))
      .map((s) => {
        const status = statusOf(s);
        // An earlier draft may have read it. This one didn't.
        return { id: s.id, name: s.name, why: status === 'read' ? 'ready' : status };
      }),
    lost: sources.filter((s) => wasRead(s.id) && !canQuote(s)).length,
    check: steps.flatMap(({ id, name, confidence }) =>
      confidence.level === 'normal' ? [] : [{ id, name, why: confidence.why }],
    ),
  };
}
