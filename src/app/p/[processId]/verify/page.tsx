import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/verify'>) {
  const { processId } = await params;
  return processMetadata(processId, 'Verify');
}

export default async function VerifyPage({ params }: PageProps<'/p/[processId]/verify'>) {
  const { processId } = await params;
  return (
    <ProcessFrame processId={processId} viewing="verify">
      {(p) => (
        <>
          <PageHeading title={`Send ${p.name} for verification`} />
          <p>This page is coming soon.</p>
        </>
      )}
    </ProcessFrame>
  );
}
