import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';

export default async function DraftPage({ params }: PageProps<'/p/[processId]/draft'>) {
  const { processId } = await params;
  return (
    <ProcessFrame processId={processId} viewing="draft">
      {(p) => (
        <>
          <PageHeading title={p.draft ? `${p.name}, draft ${p.draft.number}` : `${p.name}: no draft yet`} />
          <p>This page is coming soon.</p>
        </>
      )}
    </ProcessFrame>
  );
}
