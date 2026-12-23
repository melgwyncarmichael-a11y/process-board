import { KeepChecking } from '@/components/drafting/KeepChecking';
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
  const { view: shown, step, ask, answer, compare } = await searchParams;
  const one = (value?: string | string[]) => (typeof value === 'string' ? value : undefined);
  const view = await api.getDraft(processId);
  const drafting = view?.canSee ? view.drafting : null;
  return (
    <ProcessFrame processId={processId} viewing="draft">
      {(p) =>
        view && (
          <>
            {view.canSee && (
              <KeepChecking
                current={view.draft?.number ?? 0}
                making={drafting?.state === 'working' ? drafting.makes : undefined}
                failed={drafting?.state === 'failed' ? drafting.makes : undefined}
              />
            )}
            <DraftPageView
              processId={p.id}
              name={p.name}
              view={view}
              list={shown === 'list'}
              step={one(step)}
              ask={one(ask)}
              answer={one(answer)}
              compare={one(compare)}
            />
          </>
        )
      }
    </ProcessFrame>
  );
}
