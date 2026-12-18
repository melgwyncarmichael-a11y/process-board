import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/sources'>) {
  const { processId } = await params;
  return processMetadata(processId, 'Sources');
}

export default async function SourcesPage({ params }: PageProps<'/p/[processId]/sources'>) {
  const { processId } = await params;
  return (
    <ProcessFrame processId={processId} viewing="sources">
      {() => (
        <>
          <PageHeading title="What happens today?" />
          <p>This page is coming soon.</p>
        </>
      )}
    </ProcessFrame>
  );
}
