import type { ActivityItem } from '@/lib/home';
import styles from './Home.module.css';

export function ActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <section className={styles.section}>
      <h2>Recent activity</h2>
      {items.length === 0 ? (
        <p>Nothing has happened yet.</p>
      ) : (
        <ul aria-label="Recent activity" className={styles.list}>
          {items.map((a) => (
            <li key={a.id} className={styles.activity}>
              <b>{a.actor}</b> {a.text}
              {a.comment && <>: “{a.comment}”</>}
              <div className={styles.detail}>{a.when}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
