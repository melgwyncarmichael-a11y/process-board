import type { ProcessSummary } from './types';

/** Automation ideas open only for an approved version. */
export function canOpenAutomate(p: ProcessSummary, version: number): boolean {
  return p.access === 'granted' && p.version?.number === version && p.version.status === 'approved';
}
