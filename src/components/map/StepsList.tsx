import Link from 'next/link';
import { type Evidence, around } from '@/lib/map';
import { ChangeMark, ConfidenceTag } from './ConfidenceTag';
import { placeId } from '@/lib/draft-links';
import styles from './Map.module.css';
import { Neighbours } from './Neighbours';
import type { StepsProps } from './ProcessMap';

/** Such as "From: HR–IT onboarding chat, 2 Dec, 11:40, and 1 more". */
function From({ evidence }: { evidence: Evidence[] }) {
  const shown = evidence.flatMap((e) => (e.state === 'shown' ? [e] : []));
  if (shown.length === 0) return null;
  const [{ source, at }] = shown;
  return (
    <p>
      <b>From:</b> {source}
      {at && `, ${at}`}
      {shown.length > 1 && `, and ${shown.length - 1} more`}
    </p>
  );
}

/** Everything the map says, in words. */
export function StepsList({ draft, chosen, links, compared }: StepsProps) {
  return (
    <ol className={styles.list} aria-label={compared ? `Steps in draft ${draft.number}` : 'Steps'}>
      {draft.steps.map((step, i) => {
        const row = draft.rows.find((r) => r.id === step.rowId)!;
        const tag = compared?.tags[step.id];
        const name = `${i + 1}. ${step.name}`;
        const { after, backFrom, backTo } = around(draft, step.id);
        return (
          <li key={step.id}>
            {links ? (
              <Link
                id={placeId(step.id)}
                href={links.step(step.id)}
                className={styles.stepLink}
                aria-current={step.id === chosen ? 'true' : undefined}
              >
                {name}
              </Link>
            ) : (
              <b>{name}</b>
            )}
            <p>
              {row.name}
              {row.outside && ' (outside company)'}
            </p>
            <div className={styles.order}>
              {after.length === 0 && <p>Starts the process</p>}
              <Neighbours short label="After" list={after} links={links} />
              <Neighbours short label="Can come back from" list={backFrom} links={links} />
              <Neighbours short label="Can go back to" list={backTo} links={links} />
              <From evidence={step.evidence} />
              {tag && <ChangeMark tag={tag} />}
              <ConfidenceTag level={step.confidence.level} />
              {step.hasQuestion && <p className={styles.slow}>The AI has a question</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
