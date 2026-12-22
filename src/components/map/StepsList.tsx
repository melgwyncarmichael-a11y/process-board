import Link from 'next/link';
import { type DraftMap, around } from '@/lib/map';
import { type DraftLinks, placeId } from './links';
import styles from './Map.module.css';
import { Neighbours } from './Neighbours';

type Props = { draft: DraftMap; chosen?: string; links: DraftLinks };

/** Everything the map says, in words. */
export function StepsList({ draft, chosen, links }: Props) {
  return (
    <ol className={styles.list} aria-label="Steps">
      {draft.steps.map((step, i) => {
        const row = draft.rows.find((r) => r.id === step.rowId)!;
        const { after, backFrom, backTo } = around(draft, step.id);
        return (
          <li key={step.id}>
            <Link
              id={placeId(step.id)}
              href={links.step(step.id)}
              className={styles.stepLink}
              aria-current={step.id === chosen ? 'true' : undefined}
            >
              {i + 1}. {step.name}
            </Link>
            <p>
              {row.name}
              {row.outside && ' (outside company)'}
            </p>
            <div className={styles.order}>
              {after.length === 0 && <p>Starts the process</p>}
              <Neighbours short label="After" list={after} links={links} />
              <Neighbours short label="Can come back from" list={backFrom} links={links} />
              <Neighbours short label="Can go back to" list={backTo} links={links} />
              {step.hasQuestion && <p className={styles.slow}>The AI has a question</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
