import Link from 'next/link';
import { Quote } from '@/components/Quote';
import form from '@/components/form/Form.module.css';
import type { Evidence } from '@/lib/map';
import styles from './Map.module.css';

type Props = { processId: string; evidence: Evidence[]; labelledBy: string };

/** Quotes, each with its source and when it was said. */
export function EvidenceList({ processId, evidence, labelledBy }: Props) {
  const link = (e: Exclude<Evidence, { state: 'removed' }>) => (
    <Link href={`/p/${processId}/sources?preview=${e.sourceId}#preview`}>{e.source}</Link>
  );
  return (
    <ul className={styles.evidence} aria-labelledby={labelledBy}>
      {evidence.map((e, i) => (
        <li key={i} className={e.state === 'shown' ? undefined : styles.lost}>
          {e.state === 'shown' && (
            <>
              <p>
                “<Quote parts={e.quote} />”
              </p>{' '}
              <p className={form.hint}>
                {link(e)}
                {e.at && `, ${e.at}`}
              </p>
            </>
          )}
          {e.state === 'not_usable' && (
            <>
              <p>The words aren&apos;t shown, because this source can&apos;t be used now.</p>{' '}
              <p className={form.hint}>{link(e)}</p>
            </>
          )}
          {e.state === 'removed' && <p>The source this came from was removed.</p>}
        </li>
      ))}
    </ul>
  );
}
