import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { processMetadata } from '@/lib/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]'>) {
  const { processId } = await params;
  return processMetadata(processId);
}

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
