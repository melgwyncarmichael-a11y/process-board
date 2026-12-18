import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/access'>) {
  const { processId } = await params;
  return processMetadata(processId, 'Access');
}

export default async function AccessPage({ params }: PageProps<'/p/[processId]/access'>) {
  const { processId } = await params;
  return (
    <ProcessFrame processId={processId}>
      {(p) => (
        <>
          <PageHeading title={`Who can see and change ${p.name}`} />
          <p>This page is coming soon.</p>
        </>
      )}
    </ProcessFrame>
  );
}
