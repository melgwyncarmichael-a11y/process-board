import 'server-only';
import type { Evidence } from '@/lib/map';
import type { SourceRecord, StepRecord } from './sample-data';
import { statusOf } from './source-status';
import { quoteFrom } from './sources';

/**
 * The words a step or a question came from. Only words that everyone still agrees to leave the server.
 * A source that can't be used is listed once, after the rest, and one that was removed isn't named.
 */
export function evidenceFor({ evidence }: Pick<StepRecord, 'evidence'>, sources: SourceRecord[]): Evidence[] {
  const shown: Evidence[] = [];
  const lost = new Map<string, Evidence>();
  for (const { sourceId, quote, at } of evidence) {
    const source = sources.find((s) => s.id === sourceId);
    if (!source) lost.set(sourceId, { state: 'removed' });
    else if (statusOf(source) !== 'read') lost.set(sourceId, { state: 'not_usable', sourceId, source: source.name });
    else shown.push({ state: 'shown', sourceId, source: source.name, at, quote: quoteFrom(source, quote) });
  }
  return [...shown, ...lost.values()];
}
