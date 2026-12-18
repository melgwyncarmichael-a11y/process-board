import Link from 'next/link';
import styles from './StepBar.module.css';
import type { StepId, StepItem } from './progress';

/** `current` is where the process is; `viewing` is the step whose page is open. */
export function StepBar({ items, viewing }: { items: StepItem[]; viewing?: StepId }) {
  return (
    <ol aria-label="Process steps" className={styles.bar}>
      {items.map((item) => {
        const props = {
          className: styles.step,
          'aria-current': item.state === 'current' ? ('step' as const) : undefined,
        };
        const content = (
          <>
            <span className={item.id === viewing ? `${styles.title} ${styles.viewing}` : styles.title}>
              {item.state === 'done' && <span aria-hidden="true">✓ </span>}
              {item.title}
            </span>
            <span className={styles.status}>{item.status}</span>
            {item.state === 'done' && <span className="visually-hidden">Done</span>}
            {item.id === viewing && <span className="visually-hidden">Viewing</span>}
          </>
        );
        return (
          <li key={item.id} data-state={item.state} className={styles.item}>
            {item.href ? (
              <Link href={item.href} {...props}>
                {content}
              </Link>
            ) : (
              <div {...props}>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
