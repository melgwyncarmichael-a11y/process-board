import Link from 'next/link';
import table from '@/components/Table.module.css';
import type { ProcessItem } from '@/lib/home';
import { roleName } from '@/lib/role-name';
import styles from './Home.module.css';

export function ProcessList({ title, items }: { title: string; items: ProcessItem[] }) {
  return (
    <section className={styles.section}>
      <h2>{title}</h2>
      <ul aria-label={title} className={styles.list}>
        {items.map((p) => (
          <li key={p.id}>
            <Link href={`/p/${p.id}`} className={styles.process}>
              <span className={styles.processText}>
                <b>{p.name}</b> <span className={styles.detail}>{p.status}</span>
              </span>{' '}
              <span className={table.chip}>{roleName(p.role)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
