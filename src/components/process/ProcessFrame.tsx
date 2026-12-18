import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { PageHeading } from '@/components/PageHeading';
import { getProcessSummary } from '@/lib/process-summary';
import type { GrantedProcess } from '@/lib/types';
import { Breadcrumb } from './Breadcrumb';
import styles from './Process.module.css';
import { StepBar } from './StepBar';
import { type StepId, processSteps } from './progress';

type Props = {
  processId: string;
  /** The step this page belongs to, if any. */
  viewing?: StepId;
  children: (p: GrantedProcess) => ReactNode;
};

/**
 * Every page for a process goes through here. `children` is a function so that
 * nothing about a restricted process is ever created for someone without access.
 */
export async function ProcessFrame({ processId, viewing, children }: Props) {
  const p = await getProcessSummary(processId);
  if (!p) notFound();

  if (p.access === 'none') {
    return (
      <>
        <Breadcrumb trail={[p.name]} />
        <PageHeading title={p.name}>
          <p>You don&apos;t have access to this process. The owner will get your request.</p>
        </PageHeading>
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" disabled>
            Request access
          </button>
          <span>Coming soon</span>
          <Link href="/processes" className="btn">
            Back to processes
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <Breadcrumb trail={[p.area, p.name]} />
      <StepBar items={processSteps(p)} viewing={viewing} />
      {children(p)}
    </>
  );
}
