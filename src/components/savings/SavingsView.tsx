import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import type { SavingsView as View } from '@/lib/savings';
import { SavingsEditor } from './SavingsEditor';

type Props = { processId: string; name: string; owner: string; view: View; step?: string };

export function SavingsView({ processId, name, owner, view, step }: Props) {
  if (!view.canSee) {
    return (
      <PageHeading title={`${name}: savings`}>
        <p>This page is for people working on this process.</p>
      </PageHeading>
    );
  }
  if (view.draft === null || view.steps.length === 0) {
    return (
      <PageHeading title={`${name}: savings`}>
        <p>You can put in time, cost and errors for each step once there is a draft.</p>
        <p>
          <Link href={`/p/${processId}/draft`}>Go to the draft</Link>
        </p>
      </PageHeading>
    );
  }
  const { steps } = view;
  // Where there is most to see: a step with a change, or else the first one.
  const chosen = steps.find((s) => s.id === step) ?? steps.find((s) => s.saved?.whatIf) ?? steps[0];
  return (
    <>
      <PageHeading
        title={`${name}: savings`}
        action={
          <Link href={`/p/${processId}/draft`} className="btn">
            Back to the draft
          </Link>
        }
      >
        <p>Put in what each step takes today, then try a change to see what it would save.</p>
        <p>The AI never fills in a number here.</p>
      </PageHeading>
      <SavingsEditor processId={processId} owner={owner} view={view} chosen={chosen} />
    </>
  );
}
