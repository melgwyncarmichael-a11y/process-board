import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { ProcessMeta } from '@/components/process/ProcessMeta';
import { processMetadata } from '@/server/process-title';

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
          <PageHeading title={p.name}>
            <ProcessMeta process={p} />
          </PageHeading>
          <p>This page is coming soon.</p>
        </>
      )}
    </ProcessFrame>
  );
}
