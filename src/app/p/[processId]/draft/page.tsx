import { DraftPageView } from '@/components/map/DraftPageView';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { api } from '@/server/api';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/draft'>) {
  const { processId } = await params;
  return processMetadata(processId, 'Draft');
}

export default async function DraftPage({ params, searchParams }: PageProps<'/p/[processId]/draft'>) {
  const { processId } = await params;
  const { view: shown, step } = await searchParams;
  const view = await api.getDraft(processId);
  return (
    <ProcessFrame processId={processId} viewing="draft">
      {(p) =>
        view && (
          <DraftPageView
            processId={p.id}
            name={p.name}
            view={view}
            list={shown === 'list'}
            step={typeof step === 'string' ? step : undefined}
          />
        )
      }
    </ProcessFrame>
  );
}
