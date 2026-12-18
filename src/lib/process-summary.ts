import type { ProcessSummary } from './types';

// Made-up sample data. Replaced by the API client later.
const SAMPLE: ProcessSummary[] = [
  {
    access: 'granted',
    id: 'onboarding',
    name: 'Onboarding',
    area: 'Hire to retire',
    draft: { number: 3, openQuestions: 0 },
    sources: { read: 4, onHold: 1 },
    version: { number: 1, status: 'in_review', verified: 3, verifiers: 4, approver: 'Daniel Ong' },
  },
  {
    access: 'granted',
    id: 'expense-claims',
    name: 'Expense claims',
    area: 'Record to report',
    draft: { number: 4, openQuestions: 0 },
    sources: { read: 6, onHold: 0 },
    version: { number: 2, status: 'approved', verified: 3, verifiers: 3, approver: 'Daniel Ong' },
  },
  {
    access: 'granted',
    id: 'payroll-changes',
    name: 'Payroll changes',
    area: 'Hire to retire',
    sources: { read: 2, onHold: 1 },
  },
  { access: 'none', id: 'disciplinary-cases', name: 'Disciplinary cases' },
];

export async function getProcessSummary(id: string): Promise<ProcessSummary | null> {
  return SAMPLE.find((p) => p.id === id) ?? null;
}

/** Automation ideas open only for an approved version. */
export function canOpenAutomate(p: ProcessSummary, version: number): boolean {
  return p.access === 'granted' && p.version?.number === version && p.version.status === 'approved';
}
