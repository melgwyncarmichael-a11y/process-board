import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';

export default async function ProcessPage({ params }: PageProps<'/p/[processId]'>) {
  const { processId } = await params;
  return (
    <ProcessFrame processId={processId}>
      {(p) => (
        <>
          <PageHeading title={p.name} />
          <p>This page is coming soon.</p>
        </>
      )}
    </ProcessFrame>
  );
}
