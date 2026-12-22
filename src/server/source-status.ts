import 'server-only';
import type { Private } from '@/lib/privacy';
import type { Answer, SourceStatus } from '@/lib/sources';
import type { SourceCounts } from '@/lib/types';
import type { SourceRecord, VisibleRecord } from './sample-data';

/** A yes covers only what the AI could see when it was given. */
export const isCovered = (covers: Private[] = [], visible: VisibleRecord[] = []) =>
  visible.every((v) => covers.includes(v.what));

/** Someone outside the company hasn't agreed yet, or not to everything the AI can see now. */
export const needsPermission = (consent: { note?: string; covers?: Private[] }, visible?: VisibleRecord[]) =>
  !consent.note || !isCovered(consent.covers, visible);

/** An answer as it counts now: a yes that no longer covers everything is waiting again. */
export const answerNow = (p: { answer: Answer; covers?: Private[] }, visible?: VisibleRecord[]): Answer =>
  p.answer === 'given' && !isCovered(p.covers, visible) ? 'waiting' : p.answer;

/** Consent comes first: without it a source is on hold, even if a draft used it before. */
export function statusOf({ consent, used, progress, visible }: SourceRecord): SourceStatus {
  if (consent.type === 'people') {
    const answers = consent.people.map((p) => answerNow(p, visible));
    if (answers.includes('refused')) return 'refused';
    if (answers.includes('waiting')) return 'on_hold';
  }
  if (consent.type === 'outside' && needsPermission(consent, visible)) return 'on_hold';
  if (used) return 'read';
  return progress === undefined ? 'ready' : 'transcribing';
}

/** Its words may be shown, because everyone agrees now. */
export const canQuote = (source: SourceRecord) => !['on_hold', 'refused'].includes(statusOf(source));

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
