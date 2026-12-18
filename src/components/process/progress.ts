import type { GrantedProcess } from '@/lib/types';

export type StepId = 'sources' | 'draft' | 'verify' | 'approve' | 'automate';
export type StepState = 'done' | 'current' | 'future';
export type StepItem = { id: StepId; title: string; status: string; state: StepState; href?: string };

const ORDER: StepId[] = ['sources', 'draft', 'verify', 'approve', 'automate'];

/** Where the process is now, whichever page is open. */
export function currentStep({ draft, version }: GrantedProcess): StepId {
  if (version?.status === 'approved') return 'automate';
  if (version) return version.verified < version.verifiers ? 'verify' : 'approve';
  return draft ? 'draft' : 'sources';
}

export function processSteps(p: GrantedProcess): StepItem[] {
  const { draft, sources, version } = p;
  const base = `/p/${p.id}`;
  const approved = version?.status === 'approved';
  const now = ORDER.indexOf(currentStep(p));

  const steps: Omit<StepItem, 'state'>[] = [
    {
      id: 'sources',
      title: '1 Sources',
      status: `${sources.read} read, ${sources.onHold} on hold`,
      href: `${base}/sources`,
    },
    {
      id: 'draft',
      title: '2 Draft',
      status: draft
        ? `Draft ${draft.number} · ${draft.openQuestions} ${draft.openQuestions === 1 ? 'question' : 'questions'} open`
        : 'AI maps and asks',
      href: `${base}/draft`,
    },
    {
      id: 'verify',
      title: '3 Verify',
      status: version ? `${version.verified} of ${version.verifiers} people done` : 'Teams verify their steps',
      // Once a version is sent, verifying happens on the process page.
      href: version ? base : `${base}/verify`,
    },
    {
      id: 'approve',
      title: '4 Approve',
      status: p.approver ? `${approved ? 'Approved by' : 'Approver:'} ${p.approver}` : 'Approver not chosen',
      href: base,
    },
    {
      id: 'automate',
      title: '5 Automate',
      status: approved ? 'Automation ideas' : 'Opens after approval',
      href: approved ? `${base}/v/${version.number}/automate` : undefined,
    },
  ];

  return steps.map((step, i) => ({ ...step, state: i < now ? 'done' : i === now ? 'current' : 'future' }));
}
