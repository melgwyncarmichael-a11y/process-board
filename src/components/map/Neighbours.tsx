import Link from 'next/link';
import { type Neighbour, isSlow } from '@/lib/map';
import type { DraftLinks } from '@/lib/draft-links';
import styles from './Map.module.css';

type Props = { label: string; list: Neighbour[]; links?: DraftLinks; short?: boolean };

/** Such as "Comes after: Ask IT for laptop (HR operations). Waits 2 days." Nothing when there are none. */
export function Neighbours({ label, list, links, short }: Props) {
  if (list.length === 0) return null;
  return (
    <p>
      <b>{label}:</b>{' '}
      {list.map(({ step, row, arrow }, i) => {
        const wait = arrow.wait && (isSlow(arrow) ? `waits ${arrow.wait}` : arrow.wait);
        return (
          <span key={step.id}>
            {i > 0 && ' '}
            {links ? <Link href={links.step(step.id)}>{step.name}</Link> : step.name}
            {!short && ` (${row.name}${row.outside ? ', outside company' : ''}).`}
            {wait && (
              <>
                {' '}
                <span className={`${styles.together} ${isSlow(arrow) ? styles.slow : ''}`}>
                  {short ? `(${wait})` : `${wait[0].toUpperCase()}${wait.slice(1)}.`}
                </span>
              </>
            )}
            {short && i < list.length - 1 && ','}
          </span>
        );
      })}
    </p>
  );
}
