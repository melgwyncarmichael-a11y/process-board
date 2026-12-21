import 'server-only';
import type { SourceStatus } from '@/lib/sources';
import type { SourceCounts } from '@/lib/types';
import type { SourceRecord } from './sample-data';

/** Consent comes first: without it a source is on hold, even if a draft used it before. */
export function statusOf({ consent, used, progress }: SourceRecord): SourceStatus {
  if (consent.type === 'people') {
    if (consent.people.some((p) => p.answer === 'refused')) return 'refused';
    if (consent.people.some((p) => p.answer === 'waiting')) return 'on_hold';
  }
  if (consent.type === 'outside' && !consent.note) return 'on_hold';
  if (used) return 'read';
  return progress === undefined ? 'ready' : 'transcribing';
}

export function countsOf(sources: SourceRecord[]): SourceCounts {
  const statuses = sources.map(statusOf);
  const count = (...which: SourceStatus[]) => statuses.filter((s) => which.includes(s)).length;
  return {
    read: count('read'),
    ready: count('ready'),
    transcribing: count('transcribing'),
    onHold: count('on_hold', 'refused'),
  };
}
