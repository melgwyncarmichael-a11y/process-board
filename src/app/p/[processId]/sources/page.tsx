import { ProcessFrame } from '@/components/process/ProcessFrame';
import { SourcesView } from '@/components/sources/SourcesView';
import { api } from '@/server/api';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/sources'>) {
  const { processId } = await params;
  return processMetadata(processId, 'Sources');
}

export default async function SourcesPage({ params, searchParams }: PageProps<'/p/[processId]/sources'>) {
  const { processId } = await params;
  const { answer, permission, preview, changed } = await searchParams;
  const one = (value?: string | string[]) => (typeof value === 'string' ? value : undefined);
  const view = await api.getSources(processId);
  return (
    <ProcessFrame processId={processId} viewing="sources">
      {(p) =>
        view && (
          <SourcesView
            processId={p.id}
            name={p.name}
            view={view}
            answering={one(answer)}
            permitting={one(permission)}
            previewing={one(preview)}
            changed={changed === '1'}
          />
        )
      }
    </ProcessFrame>
  );
}
