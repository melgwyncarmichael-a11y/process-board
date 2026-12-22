import { notFound } from 'next/navigation';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { ShowToAi } from '@/components/sources/ShowToAi';
import { isPrivate } from '@/lib/privacy';
import { api } from '@/server/api';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/sources/[sourceId]/show'>) {
  return processMetadata((await params).processId, 'What the AI can see');
}

export default async function ShowToAiPage({ params, searchParams }: PageProps<'/p/[processId]/sources/[sourceId]/show'>) {
  const { processId, sourceId } = await params;
  const { what } = await searchParams;
  const view = await api.getSources(processId);
  const source = view?.rows?.find((r) => r.id === sourceId && r.canManage);
  const kind = isPrivate(what) && source && !source.visible[what] ? what : undefined;
  // Without access to the process, ProcessFrame answers, the same as on every other page.
  if (view && !kind) notFound();
  return (
    <ProcessFrame processId={processId} viewing="sources">
      {(p) => {
        if (!source || !kind) return null;
        const { id, name, asksAgain, usedBy, usedInSteps } = source;
        return <ShowToAi processId={p.id} source={{ id, name, asksAgain, usedBy, usedInSteps }} what={kind} />;
      }}
    </ProcessFrame>
  );
}
