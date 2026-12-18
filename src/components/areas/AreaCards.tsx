import Link from 'next/link';
import type { AreaCard } from '@/lib/areas';
import { libraryHref } from '@/lib/library';
import styles from './Areas.module.css';

function Content({ card: { name, open, planned, status } }: { card: AreaCard }) {
  return (
    <>
      <b className={styles.areaName}>{name}</b>{' '}
      {open > 0 && (
        <span>
          You can open {open} of {planned} processes
        </span>
      )}{' '}
      <span className={styles.status}>{status}</span>
      <span className={styles.bar} aria-hidden="true">
        <span style={{ width: `${(open / planned) * 100}%` }} />
      </span>
    </>
  );
}

export function AreaCards({ cards }: { cards: AreaCard[] }) {
  return (
    <ul aria-label="Process areas" className={styles.cards}>
      {cards.map((card) => (
        <li key={card.name}>
          {card.open > 0 ? (
            <Link href={libraryHref({ show: 'all', query: '' }, { area: card.name })} className={styles.card}>
              <Content card={card} />
            </Link>
          ) : (
            <div className={`${styles.card} ${styles.nothing}`}>
              <Content card={card} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
