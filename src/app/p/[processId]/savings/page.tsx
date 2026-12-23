import { ProcessFrame } from '@/components/process/ProcessFrame';
import { SavingsView } from '@/components/savings/SavingsView';
import { api } from '@/server/api';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/savings'>) {
  return processMetadata((await params).processId, 'Savings');
}

export default async function SavingsPage({ params, searchParams }: PageProps<'/p/[processId]/savings'>) {
  const { processId } = await params;
  const { step } = await searchParams;
  const view = await api.getSavings(processId);
  return (
    <ProcessFrame processId={processId}>
      {(p) =>
        view && (
          <SavingsView
            processId={p.id}
            name={p.name}
            owner={p.owner}
            view={view}
            step={typeof step === 'string' ? step : undefined}
          />
        )
      }
    </ProcessFrame>
  );
}
