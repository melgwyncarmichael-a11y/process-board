import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeading } from '@/components/PageHeading';
import { NotNow } from '@/components/changes/CompareDrafts';
import { GoBack } from '@/components/changes/GoBack';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { api } from '@/server/api';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/draft/back'>) {
  return processMetadata((await params).processId, 'Go back to the previous draft');
}

export default async function GoBackPage({ params }: PageProps<'/p/[processId]/draft/back'>) {
  const { processId } = await params;
  const view = await api.getDraft(processId);
  const plan = view?.canSee && view.draft ? view.goBack : null;
  // Without access to the process, ProcessFrame answers, the same as on every other page.
  if (view && !plan) notFound();
  return (
    <ProcessFrame processId={processId} viewing="draft">
      {(p) =>
        plan?.state === 'yes' ? (
          <GoBack processId={p.id} plan={plan} />
        ) : (
          plan && (
            <PageHeading title={`Go back to draft ${plan.to}?`}>
              <NotNow plan={plan} />
              <p>
                <Link href={`/p/${p.id}/draft`}>Back to the draft</Link>
              </p>
            </PageHeading>
          )
        )
      }
    </ProcessFrame>
  );
}
