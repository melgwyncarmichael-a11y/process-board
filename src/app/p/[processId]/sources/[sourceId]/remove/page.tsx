import { notFound } from 'next/navigation';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { RemoveSource } from '@/components/sources/RemoveSource';
import { api } from '@/server/api';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/sources/[sourceId]/remove'>) {
  return processMetadata((await params).processId, 'Remove a source');
}

export default async function RemoveSourcePage({ params }: PageProps<'/p/[processId]/sources/[sourceId]/remove'>) {
  const { processId, sourceId } = await params;
  const view = await api.getSources(processId);
  const source = view?.rows?.find((r) => r.id === sourceId && r.canRemove);
  // Without access to the process, ProcessFrame answers, the same as on every other page.
  if (view && !source) notFound();
  return (
    <ProcessFrame processId={processId} viewing="sources">
      {(p) => source && <RemoveSource processId={p.id} source={source} />}
    </ProcessFrame>
  );
}
