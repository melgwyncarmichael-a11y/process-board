import type { GrantedProcess, SourceCounts } from '@/lib/types';

export type StepId = 'sources' | 'draft' | 'verify' | 'approve' | 'automate';
export type StepState = 'done' | 'current' | 'future';
export type StepItem = { id: StepId; title: string; status: string; state: StepState; href?: string };

const ORDER: StepId[] = ['sources', 'draft', 'verify', 'approve', 'automate'];

export const STEP_NAMES: Record<StepId, string> = {
  sources: 'Sources',
  draft: 'Draft',
  verify: 'Verify',
  approve: 'Approve',
  automate: 'Automate',
};

/** Where the process is now, whichever page is open. */
export function currentStep({ draft, version }: GrantedProcess): StepId {
  if (version?.status === 'approved') return 'automate';
  if (version) return version.verified < version.verifiers ? 'verify' : 'approve';
  return draft ? 'draft' : 'sources';
}

function sourcesStatus({ read, ready, transcribing, onHold }: SourceCounts): string {
  const parts: [number, string][] = [[read, 'read'], [ready, 'ready'], [transcribing, 'transcribing'], [onHold, 'on hold']];
  return parts.flatMap(([n, word]) => (n > 0 ? [`${n} ${word}`] : [])).join(', ') || 'None yet';
}

export function processSteps(p: GrantedProcess): StepItem[] {
  const { draft, sources, version } = p;
  const base = `/p/${p.id}`;
  const approved = version?.status === 'approved';
  const now = ORDER.indexOf(currentStep(p));

  const steps: Omit<StepItem, 'state' | 'title'>[] = [
    {
      id: 'sources',
      status: sourcesStatus(sources),
      href: `${base}/sources`,
    },
    {
      id: 'draft',
      status: draft
        ? `Draft ${draft.number} · ${draft.openQuestions} ${draft.openQuestions === 1 ? 'question' : 'questions'} open`
        : 'AI maps and asks',
      href: `${base}/draft`,
    },
    {
      id: 'verify',
      status: version ? `${version.verified} of ${version.verifiers} people done` : 'Teams verify their steps',
      // Once a version is sent, verifying happens on the process page.
      href: version ? base : `${base}/verify`,
    },
    {
      id: 'approve',
      status: p.approver ? `${approved ? 'Approved by' : 'Approver:'} ${p.approver}` : 'Approver not chosen',
      href: base,
    },
    {
      id: 'automate',
      status: approved ? 'Automation ideas' : 'Opens after approval',
      href: approved ? `${base}/v/${version.number}/automate` : undefined,
    },
  ];

  return steps.map((step, i) => ({
    ...step,
    title: `${i + 1} ${STEP_NAMES[step.id]}`,
    state: i < now ? 'done' : i === now ? 'current' : 'future',
  }));
}
