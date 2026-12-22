import Link from 'next/link';
import { type DraftMap, around } from '@/lib/map';
import type { DraftLinks } from '@/lib/draft-links';
import styles from './Map.module.css';
import { ConfidenceTag } from './ConfidenceTag';
import { Neighbours } from './Neighbours';
import { StepEvidence } from './StepEvidence';

type Props = { processId: string; draft: DraftMap; id: string; list: boolean; links: DraftLinks };

export function StepBox({ processId, draft, id, list, links }: Props) {
  const step = draft.steps.find((s) => s.id === id)!;
  const row = draft.rows.find((r) => r.id === step.rowId)!;
  const { after, backFrom, then, backTo } = around(draft, id);
  return (
    <section className={styles.box} aria-labelledby="step">
      <h2 id="step" tabIndex={-1}>
        {step.name}
      </h2>
      <p>
        {row.name}
        {row.outside && ', outside company'}
      </p>
      {step.confidence.level !== 'normal' && (
        <>
          <ConfidenceTag level={step.confidence.level} />
          <p>{step.confidence.why}</p>
        </>
      )}
      {step.hasQuestion && <p className={styles.slow}>The AI has a question about this step.</p>}
      {after.length === 0 && <p>Starts the process.</p>}
      <Neighbours label="Comes after" list={after} links={links} />
      <Neighbours label="Can come back from" list={backFrom} links={links} />
      <Neighbours label="Then" list={then} links={links} />
      <Neighbours label="Can go back to" list={backTo} links={links} />
      {then.length === 0 && <p>Last step.</p>}
      <StepEvidence processId={processId} evidence={step.evidence} />
      <p>
        <Link href={links.back(id)}>Back to the {list ? 'list' : 'map'}</Link>
      </p>
    </section>
  );
}
