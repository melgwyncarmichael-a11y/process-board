import { ProcessFrame } from '@/components/process/ProcessFrame';
import { SourcesView } from '@/components/sources/SourcesView';
import { api } from '@/server/api';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/sources'>) {
  const { processId } = await params;
  return processMetadata(processId, 'Sources');
}

export default async function SourcesPage({ params }: PageProps<'/p/[processId]/sources'>) {
  const { processId } = await params;
  const view = await api.getSources(processId);
  return (
    <ProcessFrame processId={processId} viewing="sources">
      {(p) => view && <SourcesView processId={p.id} name={p.name} view={view} />}
    </ProcessFrame>
  );
}
